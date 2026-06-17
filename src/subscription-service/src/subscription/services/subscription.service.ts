import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service.js';
import { FxClientService } from './fx-client.service.js';
import { NotificationClientService } from './notification-client.service.js';

interface Plan {
  id: string;
  nombre: string;
  descripcion: string;
  precio_monto: number;
  codigo_moneda: string;
  max_perfiles: number;
  calidad_video: string;
  activo: boolean;
}

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly fxClient: FxClientService,
    private readonly notificationClient: NotificationClientService,
  ) {}

  private formatAuditDetalle(accion: string, detalleRaw: string): string {
    if (!detalleRaw) return '';

    let detalle: Record<string, unknown>;
    try {
      detalle = JSON.parse(detalleRaw);
    } catch {
      return detalleRaw;
    }

    switch (accion) {
      case 'CREATE':
        return `Plan asignado: ${detalle.plan_nombre || detalle.plan_id || 'desconocido'}`;
      case 'CHANGE_PLAN':
        return `Cambio de plan: ${detalle.plan_nombre_anterior || detalle.plan_id_anterior || 'desconocido'} → ${detalle.plan_nombre_nuevo || detalle.plan_id_nuevo || 'desconocido'}`;
      case 'CANCEL':
        return 'Suscripción cancelada';
      case 'EXPIRE':
        return 'Suscripción vencida';
      case 'REACTIVATE':
        return 'Suscripción reactivada';
      default:
        return detalleRaw;
    }
  }

  // ── Existentes ───────────────────────────────────────────────────────────

  async ensureAccountSubscription(data: { userId: string }) {
    const { userId } = data;

    const existing = await this.getActiveSuscripcion(userId);
    if (existing) {
      return {
        active: true,
        subscriptionId: existing.suscripcion_id,
        planId: existing.plan_id,
        maxProfiles: existing.max_perfiles,
        errorMessage: '',
      };
    }

    try {
      const planResult = await this.db.query<Plan & { max_perfiles: number }>(
        `SELECT id, max_perfiles FROM planes WHERE nombre = 'Basico' AND activo = true LIMIT 1`,
      );
      if (planResult.rowCount === 0) {
        return { active: false, subscriptionId: '', planId: '', maxProfiles: 1, errorMessage: 'Plan básico no encontrado' };
      }

      const plan = planResult.rows[0];
      const ahora = new Date();
      const proxCobro = new Date(ahora);
      proxCobro.setDate(proxCobro.getDate() + 30);

      const insertResult = await this.db.query<{ id: string }>(
        `INSERT INTO suscripciones (usuario_id, plan_id, estado, iniciado_en, proximo_cobro_en)
         VALUES ($1, $2, 'activa', $3, $4) RETURNING id`,
        [userId, plan.id, ahora, proxCobro],
      );

      return {
        active: true,
        subscriptionId: insertResult.rows[0].id,
        planId: plan.id,
        maxProfiles: plan.max_perfiles,
        errorMessage: '',
      };
    } catch (error) {
      this.logger.error(`ensureAccountSubscription error: ${(error as Error).message}`);
      return { active: true, subscriptionId: '', planId: '', maxProfiles: 1, errorMessage: '' };
    }
  }

  async getAccountSubscriptionStatus(data: { userId: string }) {
    const { userId } = data;
    const sub = await this.getActiveSuscripcion(userId);

    if (!sub) {
      return { active: false, subscriptionId: '', planId: '', maxProfiles: 0, errorMessage: 'Sin suscripción activa' };
    }

    return {
      active: true,
      subscriptionId: sub.suscripcion_id,
      planId: sub.plan_id,
      maxProfiles: sub.max_perfiles,
      errorMessage: '',
    };
  }

  // ── Nuevos ───────────────────────────────────────────────────────────────

  async getPlans(data: { currency: string }) {
    const currency = (data.currency || 'USD').toUpperCase();

    const result = await this.db.query<Plan>(
      `SELECT id, nombre, descripcion, precio_monto, codigo_moneda, max_perfiles, calidad_video, activo
       FROM planes WHERE activo = true ORDER BY precio_monto ASC`,
    );

    const plans = result.rows;

    if (currency === 'USD') {
      return {
        plans: plans.map((p) => this.mapPlan(p, p.precio_monto, 'USD', false)),
        currency: 'USD',
        isFallbackCurrency: false,
        isFromCache: false,
      };
    }

    let isFallback = false;
    let isFromCache = false;
    const convertedPlans = await Promise.all(
      plans.map(async (p) => {
        const { convertedAmount, isFallback: fallback, fromCache } = await this.fxClient.convertAmount('USD', currency, p.precio_monto);
        if (fallback) isFallback = true;
        if (fromCache) isFromCache = true;
        return this.mapPlan(p, convertedAmount, isFallback ? 'USD' : currency, fallback);
      }),
    );

    return { plans: convertedPlans, currency: isFallback ? 'USD' : currency, isFallbackCurrency: isFallback, isFromCache };
  }

  async processPayment(data: {
    userId: string;
    planId: string;
    currency: string;
    cardNumber: string;
    cardHolder: string;
    expiryMonth: string;
    expiryYear: string;
  }) {
    const { userId, planId, currency: rawCurrency, cardNumber, cardHolder } = data;
    const currency = (rawCurrency || 'USD').toUpperCase();

    const planResult = await this.db.query<Plan>(
      `SELECT id, nombre, precio_monto FROM planes WHERE id = $1 AND activo = true`,
      [planId],
    );
    if (planResult.rowCount === 0) {
      return { success: false, subscriptionId: '', paymentId: '', amountPaid: 0, currency, errorMessage: 'Plan no encontrado' };
    }

    const plan = planResult.rows[0];
    let precio = plan.precio_monto;
    let rate = 1;

    if (currency !== 'USD') {
      const fx = await this.fxClient.convertAmount('USD', currency, plan.precio_monto);
      precio = fx.convertedAmount;
      rate = fx.rate;
    }

    const ultimos4 = (cardNumber || '').replace(/\s/g, '').slice(-4);

    try {
      let subscriptionId = '';
      let paymentId = '';

      await this.db.transaction(async (client) => {
        await client.query(
          `UPDATE suscripciones SET estado = 'cancelada' WHERE usuario_id = $1 AND estado = 'activa'`,
          [userId],
        );

        const ahora = new Date();
        const proxCobro = new Date(ahora);
        proxCobro.setDate(proxCobro.getDate() + 30);

        const subResult = await client.query<{ id: string }>(
          `INSERT INTO suscripciones (usuario_id, plan_id, estado, iniciado_en, proximo_cobro_en)
           VALUES ($1, $2, 'activa', $3, $4) RETURNING id`,
          [userId, planId, ahora, proxCobro],
        );
        subscriptionId = subResult.rows[0].id;

        const pagoResult = await client.query<{ id: string }>(
          `INSERT INTO pagos_suscripcion (suscripcion_id, monto, codigo_moneda, tipo_cambio, tarjeta_ultimos_4, titular_tarjeta, estado)
           VALUES ($1, $2, $3, $4, $5, $6, 'exitoso') RETURNING id`,
          [subscriptionId, precio, currency, rate, ultimos4, cardHolder || ''],
        );
        paymentId = pagoResult.rows[0].id;
      });

      this.logger.log(`Pago simulado exitoso: usuario=${userId}, plan=${plan.nombre}, monto=${precio} ${currency}`);

      this.notificationClient.sendPurchaseReceipt(userId, plan.nombre, Math.round(precio * 100) / 100, currency, paymentId);

      return {
        success: true,
        subscriptionId,
        paymentId,
        amountPaid: Math.round(precio * 100) / 100,
        currency,
        errorMessage: '',
      };
    } catch (error) {
      this.logger.error(`processPayment error: ${(error as Error).message}`);
      return { success: false, subscriptionId: '', paymentId: '', amountPaid: 0, currency, errorMessage: 'Error al procesar el pago' };
    }
  }

  async cancelSubscription(data: { userId: string }) {
    const { userId } = data;

    const sub = await this.getActiveSuscripcion(userId);
    if (!sub) {
      return { success: false, message: 'No existe suscripción activa para cancelar' };
    }

    await this.db.query(
      `UPDATE suscripciones
       SET estado = 'pendiente_cancelacion', finalizado_en = proximo_cobro_en
       WHERE id = $1`,
      [sub.suscripcion_id],
    );

    return { success: true, message: `Suscripción cancelada. Acceso hasta: ${sub.proximo_cobro_en ?? 'fin de ciclo'}` };
  }

  async changePlan(data: { userId: string; newPlanId: string }) {
    const { userId, newPlanId } = data;

    const sub = await this.getActiveSuscripcion(userId);
    if (!sub) {
      return { success: false, message: 'No existe suscripción activa' };
    }

    if (sub.plan_id === newPlanId) {
      return { success: false, message: 'Ya cuentas con este plan. No se realizará ningún cambio.' };
    }

    const planResult = await this.db.query<Plan>(
      `SELECT id, precio_monto FROM planes WHERE id = $1 AND activo = true`,
      [newPlanId],
    );
    if (planResult.rowCount === 0) {
      return { success: false, message: 'Plan no encontrado' };
    }

    const newPlan = planResult.rows[0];
    const currentPlan = await this.db.query<Plan>(
      `SELECT precio_monto FROM planes WHERE id = $1`,
      [sub.plan_id],
    );

    const isUpgrade = parseFloat(String(newPlan.precio_monto)) > parseFloat(String(currentPlan.rows[0]?.precio_monto ?? 0));
    const proxCobro = new Date();
    proxCobro.setDate(proxCobro.getDate() + 30);

    if (isUpgrade) {
      await this.db.query(
        `UPDATE suscripciones SET plan_id = $1, proximo_cobro_en = $2, plan_pendiente_id = NULL WHERE id = $3`,
        [newPlanId, proxCobro, sub.suscripcion_id],
      );
      return { success: true, message: 'Plan actualizado de forma inmediata (upgrade).' };
    } else {
      await this.db.query(
        `UPDATE suscripciones SET plan_pendiente_id = $1 WHERE id = $2`,
        [newPlanId, sub.suscripcion_id],
      );
      return { success: true, message: 'Downgrade programado. Tu plan cambiará al inicio del siguiente ciclo de facturación.' };
    }
  }

  async getSubscriptionDetail(data: { userId: string }) {
    const { userId } = data;

    const result = await this.db.query<{
      suscripcion_id: string;
      plan_id: string;
      plan_nombre: string;
      max_perfiles: number;
      calidad_video: string;
      estado: string;
      iniciado_en: Date;
      proximo_cobro_en: Date | null;
      plan_pendiente_id: string | null;
      plan_pendiente_nombre: string | null;
    }>(
      `SELECT s.id AS suscripcion_id, s.plan_id, p.nombre AS plan_nombre,
              p.max_perfiles, p.calidad_video, s.estado, s.iniciado_en, s.proximo_cobro_en,
              s.plan_pendiente_id, pp.nombre AS plan_pendiente_nombre
       FROM suscripciones s
       JOIN planes p ON s.plan_id = p.id
       LEFT JOIN planes pp ON s.plan_pendiente_id = pp.id
       WHERE s.usuario_id = $1 AND s.estado IN ('activa','pendiente_cancelacion')
       ORDER BY s.iniciado_en DESC LIMIT 1`,
      [userId],
    );

    if (result.rowCount === 0) {
      return { active: false, subscriptionId: '', planId: '', planNombre: '', maxPerfiles: 0, calidadVideo: '', estado: '', iniciadoEn: 0, proximoCobroEn: 0, planPendienteId: '', planPendienteNombre: '', errorMessage: 'Sin suscripción' };
    }

    const row = result.rows[0];
    return {
      active: row.estado === 'activa',
      subscriptionId: row.suscripcion_id,
      planId: row.plan_id,
      planNombre: row.plan_nombre,
      maxPerfiles: row.max_perfiles,
      calidadVideo: row.calidad_video,
      estado: row.estado,
      iniciadoEn: row.iniciado_en ? new Date(row.iniciado_en).getTime() : 0,
      proximoCobroEn: row.proximo_cobro_en ? new Date(row.proximo_cobro_en).getTime() : 0,
      planPendienteId: row.plan_pendiente_id ?? '',
      planPendienteNombre: row.plan_pendiente_nombre ?? '',
      errorMessage: '',
    };
  }

  async getSubscriptionAuditLog(filters: { accion?: string; desde?: string; hasta?: string; page?: number; limit?: number }) {
    const { accion, desde, hasta, page = 1, limit = 20 } = filters;
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIdx = 1;

    if (accion) {
      conditions.push(`accion = $${paramIdx}`);
      params.push(accion);
      paramIdx++;
    }
    if (desde) {
      conditions.push(`creado_en >= $${paramIdx}`);
      params.push(desde);
      paramIdx++;
    }
    if (hasta) {
      conditions.push(`creado_en <= $${paramIdx}`);
      params.push(hasta + ' 23:59:59.999');
      paramIdx++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;

    const countResult = await this.db.query<{ total: string }>(
      `SELECT COUNT(*)::int AS total FROM auditoria_suscripciones ${where}`,
      params,
    );
    const total = Number(countResult.rows[0]?.total ?? 0);

    const dataResult = await this.db.query<{
      id: string;
      creado_en: Date;
      accion: string;
      suscripcion_id: string;
      usuario_id: string;
      estado_anterior: string;
      estado_nuevo: string;
      detalle: string;
    }>(
      `SELECT id, creado_en, accion, suscripcion_id, usuario_id,
              COALESCE(estado_anterior, '') AS estado_anterior,
              COALESCE(estado_nuevo, '') AS estado_nuevo,
              COALESCE(detalle::text, '') AS detalle
       FROM auditoria_suscripciones ${where}
       ORDER BY creado_en DESC
       LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      [...params, limit, offset],
    );

    return {
      success: true,
      data: dataResult.rows.map((r) => ({
        id: r.id,
        timestamp: r.creado_en instanceof Date ? r.creado_en.toISOString() : String(r.creado_en),
        accion: r.accion,
        suscripcionId: r.suscripcion_id || '',
        usuarioId: r.usuario_id || '',
        usuarioNombre: '',
        estadoAnterior: r.estado_anterior || '',
        estadoNuevo: r.estado_nuevo || '',
        detalle: this.formatAuditDetalle(r.accion, r.detalle),
      })),
      total,
      errorMessage: '',
    };
  }

  // ── Privados ─────────────────────────────────────────────────────────────

  private async getActiveSuscripcion(userId: string) {
    const result = await this.db.query<{
      suscripcion_id: string;
      plan_id: string;
      max_perfiles: number;
      estado: string;
      proximo_cobro_en: Date | null;
      plan_pendiente_id: string | null;
    }>(
      `SELECT s.id AS suscripcion_id, s.plan_id, p.max_perfiles, s.estado,
              s.proximo_cobro_en, s.plan_pendiente_id
       FROM suscripciones s
       JOIN planes p ON s.plan_id = p.id
       WHERE s.usuario_id = $1 AND s.estado IN ('activa','pendiente_cancelacion')
       ORDER BY s.iniciado_en DESC LIMIT 1`,
      [userId],
    );
    return result.rowCount > 0 ? result.rows[0] : null;
  }

  private mapPlan(plan: Plan, precio: number, currency: string, isFallback: boolean) {
    return {
      id: plan.id,
      nombre: plan.nombre,
      descripcion: plan.descripcion,
      precioMonto: Math.round(precio * 100) / 100,
      codigoMoneda: currency,
      maxPerfiles: plan.max_perfiles,
      calidadVideo: plan.calidad_video,
      activo: plan.activo,
    };
  }
}
