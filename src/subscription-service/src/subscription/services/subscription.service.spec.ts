import { SubscriptionService } from './subscription.service';

interface PlanRow {
  id: string;
  nombre: string;
  descripcion?: string;
  precio_monto: number;
  codigo_moneda?: string;
  max_perfiles: number;
  calidad_video?: string;
  activo?: boolean;
}

const buildDeps = () => {
  const db = {
    query: jest.fn(),
    transaction: jest.fn(),
  };
  const fxClient = { convertAmount: jest.fn() };
  const notificationClient = { sendPurchaseReceipt: jest.fn() };
  const service = new SubscriptionService(db as never, fxClient as never, notificationClient as never);
  return { service, db, fxClient, notificationClient };
};

describe('SubscriptionService', () => {
  // ── ensureAccountSubscription ─────────────────────────────────────────
  describe('ensureAccountSubscription', () => {
    it('devuelve suscripción activa existente', async () => {
      const { service } = buildDeps();
      jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue({
        suscripcion_id: 'sub-1',
        plan_id: 'plan-1',
        max_perfiles: 3,
        estado: 'activa',
      });

      await expect(service.ensureAccountSubscription({ userId: 'u1' })).resolves.toEqual({
        active: true,
        subscriptionId: 'sub-1',
        planId: 'plan-1',
        maxProfiles: 3,
        errorMessage: '',
      });
    });

    it('crea una nueva suscripción básica cuando no existe', async () => {
      const { service, db } = buildDeps();
      jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue(null);
      db.query.mockImplementation(async (sql: string) => {
        if (sql.includes("FROM planes WHERE nombre = 'Basico'")) {
          return { rowCount: 1, rows: [{ id: 'plan-basic', max_perfiles: 3 }] };
        }
        if (sql.includes('INSERT INTO suscripciones')) {
          return { rowCount: 1, rows: [{ id: 'sub-new' }] };
        }
        throw new Error(`Unexpected: ${sql}`);
      });

      const result = await service.ensureAccountSubscription({ userId: 'u1' });
      expect(result).toEqual({
        active: true,
        subscriptionId: 'sub-new',
        planId: 'plan-basic',
        maxProfiles: 3,
        errorMessage: '',
      });
    });

    it('devuelve error cuando no se encuentra el plan básico', async () => {
      const { service, db } = buildDeps();
      jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue(null);
      db.query.mockResolvedValue({ rowCount: 0, rows: [] });

      await expect(service.ensureAccountSubscription({ userId: 'u1' })).resolves.toEqual({
        active: false,
        subscriptionId: '',
        planId: '',
        maxProfiles: 1,
        errorMessage: 'Plan básico no encontrado',
      });
    });

    it('devuelve suscripción vacía en try/catch cuando db lanza error', async () => {
      const { service, db } = buildDeps();
      jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue(null);
      db.query.mockRejectedValue(new Error('db down'));

      const result = await service.ensureAccountSubscription({ userId: 'u1' });
      expect(result).toEqual({
        active: true,
        subscriptionId: '',
        planId: '',
        maxProfiles: 1,
        errorMessage: '',
      });
    });
  });

  // ── getAccountSubscriptionStatus ──────────────────────────────────────
  describe('getAccountSubscriptionStatus', () => {
    it('devuelve inactivo cuando no hay suscripción', async () => {
      const { service } = buildDeps();
      jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue(null);

      await expect(service.getAccountSubscriptionStatus({ userId: 'u1' })).resolves.toEqual({
        active: false,
        subscriptionId: '',
        planId: '',
        maxProfiles: 0,
        errorMessage: 'Sin suscripción activa',
      });
    });

    it('devuelve estado activo cuando hay suscripción', async () => {
      const { service } = buildDeps();
      jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue({
        suscripcion_id: 'sub-1',
        plan_id: 'plan-1',
        max_perfiles: 5,
        estado: 'activa',
      });

      await expect(service.getAccountSubscriptionStatus({ userId: 'u1' })).resolves.toEqual({
        active: true,
        subscriptionId: 'sub-1',
        planId: 'plan-1',
        maxProfiles: 5,
        errorMessage: '',
      });
    });
  });

  // ── getPlans ──────────────────────────────────────────────────────────
  describe('getPlans', () => {
    const basePlan: PlanRow = {
      id: 'plan-1',
      nombre: 'Basico',
      descripcion: 'Plan',
      precio_monto: 10,
      codigo_moneda: 'USD',
      max_perfiles: 3,
      calidad_video: 'HD',
      activo: true,
    };

    it('devuelve planes sin conversión cuando currency=USD', async () => {
      const { service, db, fxClient } = buildDeps();
      db.query.mockResolvedValue({ rowCount: 1, rows: [basePlan] });

      const result = await service.getPlans({ currency: 'USD' });

      expect(result).toEqual({
        plans: [
          {
            id: 'plan-1',
            nombre: 'Basico',
            descripcion: 'Plan',
            precioMonto: 10,
            codigoMoneda: 'USD',
            maxPerfiles: 3,
            calidadVideo: 'HD',
            activo: true,
          },
        ],
        currency: 'USD',
        isFallbackCurrency: false,
        isFromCache: false,
      });
      expect(fxClient.convertAmount).not.toHaveBeenCalled();
    });

    it('normaliza currency a mayúsculas y usa USD por defecto', async () => {
      const { service, db } = buildDeps();
      db.query.mockResolvedValue({ rowCount: 1, rows: [basePlan] });

      const result = await service.getPlans({ currency: '' });
      expect(result.currency).toBe('USD');
    });

    it('convierte precios cuando la currency no es USD', async () => {
      const { service, db, fxClient } = buildDeps();
      db.query.mockResolvedValue({ rowCount: 1, rows: [basePlan] });
      fxClient.convertAmount.mockResolvedValue({
        convertedAmount: 9.2,
        rate: 0.92,
        isFallback: false,
        fromCache: false,
      });

      const result = await service.getPlans({ currency: 'EUR' });

      expect(fxClient.convertAmount).toHaveBeenCalledWith('USD', 'EUR', 10);
      expect(result.currency).toBe('EUR');
      expect(result.plans[0].precioMonto).toBe(9.2);
      expect(result.plans[0].codigoMoneda).toBe('EUR');
      expect(result.isFallbackCurrency).toBe(false);
      expect(result.isFromCache).toBe(false);
    });

    it('marca isFallback y usa USD cuando la conversión cae a fallback', async () => {
      const { service, db, fxClient } = buildDeps();
      db.query.mockResolvedValue({ rowCount: 1, rows: [basePlan] });
      fxClient.convertAmount.mockResolvedValue({
        convertedAmount: 10,
        rate: 1,
        isFallback: true,
        fromCache: true,
      });

      const result = await service.getPlans({ currency: 'EUR' });

      expect(result.isFallbackCurrency).toBe(true);
      expect(result.isFromCache).toBe(true);
      expect(result.currency).toBe('USD');
      expect(result.plans[0].codigoMoneda).toBe('USD');
    });
  });

  // ── processPayment ────────────────────────────────────────────────────
  describe('processPayment', () => {
    const paymentData = {
      userId: 'u1',
      planId: 'plan-1',
      currency: 'USD',
      cardNumber: '4111 1111 1111 1111',
      cardHolder: 'Ana',
      expiryMonth: '12',
      expiryYear: '2030',
    };

    it('rechaza si el plan no existe', async () => {
      const { service, db } = buildDeps();
      db.query.mockResolvedValue({ rowCount: 0, rows: [] });

      const result = await service.processPayment(paymentData);
      expect(result).toEqual({
        success: false,
        subscriptionId: '',
        paymentId: '',
        amountPaid: 0,
        currency: 'USD',
        errorMessage: 'Plan no encontrado',
      });
    });

    it('procesa el pago en USD sin conversión', async () => {
      const { service, db, fxClient, notificationClient } = buildDeps();
      db.query.mockImplementation(async (sql: string) => {
        if (sql.includes('SELECT id, nombre, precio_monto FROM planes WHERE id = $1 AND activo = true')) {
          return { rowCount: 1, rows: [{ id: 'plan-1', nombre: 'Basico', precio_monto: 10 }] };
        }
        throw new Error(`Unexpected: ${sql}`);
      });
      db.transaction.mockImplementation(async (work: (client: unknown) => Promise<void>) => {
        const client = {
          query: jest
            .fn()
            .mockResolvedValueOnce({ rowCount: 0, rows: [] })
            .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'sub-1' }] })
            .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'pay-1' }] }),
        };
        return work(client);
      });

      const result = await service.processPayment(paymentData);

      expect(result).toEqual({
        success: true,
        subscriptionId: 'sub-1',
        paymentId: 'pay-1',
        amountPaid: 10,
        currency: 'USD',
        errorMessage: '',
      });
      expect(fxClient.convertAmount).not.toHaveBeenCalled();
      expect(notificationClient.sendPurchaseReceipt).toHaveBeenCalledWith(
        'u1',
        'Basico',
        10,
        'USD',
        'pay-1',
      );
    });

    it('convierte el precio cuando la currency no es USD', async () => {
      const { service, db, fxClient } = buildDeps();
      db.query.mockImplementation(async (sql: string) => {
        if (sql.includes('SELECT id, nombre, precio_monto FROM planes WHERE id = $1 AND activo = true')) {
          return { rowCount: 1, rows: [{ id: 'plan-1', nombre: 'Premium', precio_monto: 20 }] };
        }
        throw new Error(`Unexpected: ${sql}`);
      });
      fxClient.convertAmount.mockResolvedValue({
        convertedAmount: 18.4,
        rate: 0.92,
        isFallback: false,
        fromCache: false,
      });
      db.transaction.mockImplementation(async (work: (client: unknown) => Promise<void>) => {
        const client = {
          query: jest
            .fn()
            .mockResolvedValueOnce({ rowCount: 0, rows: [] })
            .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'sub-2' }] })
            .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'pay-2' }] }),
        };
        return work(client);
      });

      const result = await service.processPayment({ ...paymentData, currency: 'eur' });

      expect(fxClient.convertAmount).toHaveBeenCalledWith('USD', 'EUR', 20);
      expect(result.currency).toBe('EUR');
      expect(result.amountPaid).toBe(18.4);
    });

    it('extrae los últimos 4 dígitos del número de tarjeta removiendo espacios', async () => {
      const { service, db } = buildDeps();
      db.query.mockImplementation(async (sql: string) => {
        if (sql.includes('SELECT id, nombre, precio_monto FROM planes WHERE id = $1 AND activo = true')) {
          return { rowCount: 1, rows: [{ id: 'plan-1', nombre: 'Basico', precio_monto: 5 }] };
        }
        throw new Error(`Unexpected: ${sql}`);
      });

      let insertedUltimos4: string | undefined;
      let insertedHolder: string | undefined;
      db.transaction.mockImplementation(async (work: (client: unknown) => Promise<void>) => {
        const client = {
          query: jest.fn().mockImplementation(async (_sql: string, params?: unknown[]) => {
            if (_sql.startsWith('UPDATE suscripciones SET estado')) {
              return { rowCount: 0, rows: [] };
            }
            if (_sql.startsWith('INSERT INTO suscripciones')) {
              return { rowCount: 1, rows: [{ id: 'sub-x' }] };
            }
            if (_sql.startsWith('INSERT INTO pagos_suscripcion')) {
              insertedUltimos4 = params?.[4] as string;
              insertedHolder = params?.[5] as string;
              return { rowCount: 1, rows: [{ id: 'pay-x' }] };
            }
            return { rowCount: 0, rows: [] };
          }),
        };
        return work(client);
      });

      await service.processPayment({
        ...paymentData,
        cardNumber: '4111 1111 1111 1234',
        cardHolder: '',
      });

      expect(insertedUltimos4).toBe('1234');
      expect(insertedHolder).toBe('');
    });

    it('devuelve error cuando la transacción falla', async () => {
      const { service, db } = buildDeps();
      db.query.mockImplementation(async (sql: string) => {
        if (sql.includes('SELECT id, nombre, precio_monto FROM planes WHERE id = $1 AND activo = true')) {
          return { rowCount: 1, rows: [{ id: 'plan-1', nombre: 'Basico', precio_monto: 5 }] };
        }
        throw new Error(`Unexpected: ${sql}`);
      });
      db.transaction.mockRejectedValue(new Error('db tx fail'));

      const result = await service.processPayment(paymentData);
      expect(result).toEqual({
        success: false,
        subscriptionId: '',
        paymentId: '',
        amountPaid: 0,
        currency: 'USD',
        errorMessage: 'Error al procesar el pago',
      });
    });

    it('maneja cardNumber undefined extrayendo últimos 4 como string vacío', async () => {
      const { service, db } = buildDeps();
      db.query.mockImplementation(async (sql: string) => {
        if (sql.includes('SELECT id, nombre, precio_monto FROM planes WHERE id = $1 AND activo = true')) {
          return { rowCount: 1, rows: [{ id: 'plan-1', nombre: 'Basico', precio_monto: 5 }] };
        }
        throw new Error(`Unexpected: ${sql}`);
      });
      let insertedUltimos4: string | undefined;
      db.transaction.mockImplementation(async (work: (client: unknown) => Promise<void>) => {
        const client = {
          query: jest.fn().mockImplementation(async (_sql: string, params?: unknown[]) => {
            if (_sql.startsWith('UPDATE suscripciones SET estado')) {
              return { rowCount: 0, rows: [] };
            }
            if (_sql.startsWith('INSERT INTO suscripciones')) {
              return { rowCount: 1, rows: [{ id: 'sub-y' }] };
            }
            if (_sql.startsWith('INSERT INTO pagos_suscripcion')) {
              insertedUltimos4 = params?.[4] as string;
              return { rowCount: 1, rows: [{ id: 'pay-y' }] };
            }
            return { rowCount: 0, rows: [] };
          }),
        };
        return work(client);
      });

      await service.processPayment({
        ...paymentData,
        cardNumber: undefined as unknown as string,
      });

      expect(insertedUltimos4).toBe('');
    });
  });

  // ── cancelSubscription ────────────────────────────────────────────────
  describe('cancelSubscription', () => {
    it('rechaza si no hay suscripción activa', async () => {
      const { service } = buildDeps();
      jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue(null);

      const result = await service.cancelSubscription({ userId: 'u1' });
      expect(result).toEqual({
        success: false,
        message: 'No existe suscripción activa para cancelar',
      });
    });

    it('cancela la suscripción cuando existe', async () => {
      const { service, db } = buildDeps();
      jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue({
        suscripcion_id: 'sub-1',
        plan_id: 'plan-1',
        max_perfiles: 3,
        proximo_cobro_en: new Date('2026-06-15T00:00:00.000Z'),
        estado: 'activa',
      });
      db.query.mockResolvedValue({ rowCount: 1, rows: [] });

      const result = await service.cancelSubscription({ userId: 'u1' });
      expect(result.success).toBe(true);
      expect(result.message).toContain('Suscripción cancelada');
      expect(result.message).toContain('Acceso hasta:');
    });

    it('maneja proximo_cobro_en null usando texto por defecto', async () => {
      const { service, db } = buildDeps();
      jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue({
        suscripcion_id: 'sub-1',
        plan_id: 'plan-1',
        max_perfiles: 3,
        proximo_cobro_en: null,
        estado: 'activa',
      });
      db.query.mockResolvedValue({ rowCount: 1, rows: [] });

      const result = await service.cancelSubscription({ userId: 'u1' });
      expect(result.message).toContain('fin de ciclo');
    });
  });

  // ── changePlan ────────────────────────────────────────────────────────
  describe('changePlan', () => {
    it('rechaza si no hay suscripción activa', async () => {
      const { service } = buildDeps();
      jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue(null);

      const result = await service.changePlan({ userId: 'u1', newPlanId: 'p2' });
      expect(result).toEqual({ success: false, message: 'No existe suscripción activa' });
    });

    it('rechaza si el plan nuevo es igual al actual', async () => {
      const { service } = buildDeps();
      jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue({
        suscripcion_id: 'sub-1',
        plan_id: 'plan-1',
        max_perfiles: 3,
        estado: 'activa',
      });

      const result = await service.changePlan({ userId: 'u1', newPlanId: 'plan-1' });
      expect(result).toEqual({
        success: false,
        message: 'Ya cuentas con este plan. No se realizará ningún cambio.',
      });
    });

    it('rechaza si el plan nuevo no existe', async () => {
      const { service, db } = buildDeps();
      jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue({
        suscripcion_id: 'sub-1',
        plan_id: 'plan-1',
        max_perfiles: 3,
        estado: 'activa',
      });
      db.query.mockResolvedValue({ rowCount: 0, rows: [] });

      const result = await service.changePlan({ userId: 'u1', newPlanId: 'plan-missing' });
      expect(result).toEqual({ success: false, message: 'Plan no encontrado' });
    });

    it('realiza upgrade inmediato cuando el nuevo plan es más caro', async () => {
      const { service, db } = buildDeps();
      jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue({
        suscripcion_id: 'sub-1',
        plan_id: 'plan-basic',
        max_perfiles: 3,
        estado: 'activa',
      });
      db.query.mockImplementation(async (sql: string) => {
        if (sql.includes('SELECT id, precio_monto FROM planes WHERE id = $1 AND activo = true')) {
          return { rowCount: 1, rows: [{ id: 'plan-premium', precio_monto: 30 }] };
        }
        if (sql.includes('SELECT precio_monto FROM planes WHERE id = $1')) {
          return { rowCount: 1, rows: [{ precio_monto: 10 }] };
        }
        if (sql.includes('UPDATE suscripciones SET plan_id')) {
          return { rowCount: 1, rows: [] };
        }
        throw new Error(`Unexpected: ${sql}`);
      });

      const result = await service.changePlan({ userId: 'u1', newPlanId: 'plan-premium' });
      expect(result).toEqual({
        success: true,
        message: 'Plan actualizado de forma inmediata (upgrade).',
      });
    });

    it('programa downgrade cuando el nuevo plan es más barato', async () => {
      const { service, db } = buildDeps();
      jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue({
        suscripcion_id: 'sub-1',
        plan_id: 'plan-premium',
        max_perfiles: 5,
        estado: 'activa',
      });
      db.query.mockImplementation(async (sql: string) => {
        if (sql.includes('SELECT id, precio_monto FROM planes WHERE id = $1 AND activo = true')) {
          return { rowCount: 1, rows: [{ id: 'plan-basic', precio_monto: 10 }] };
        }
        if (sql.includes('SELECT precio_monto FROM planes WHERE id = $1')) {
          return { rowCount: 1, rows: [{ precio_monto: 20 }] };
        }
        if (sql.includes('UPDATE suscripciones SET plan_pendiente_id')) {
          return { rowCount: 1, rows: [] };
        }
        throw new Error(`Unexpected: ${sql}`);
      });

      const result = await service.changePlan({ userId: 'u1', newPlanId: 'plan-basic' });
      expect(result).toEqual({
        success: true,
        message: 'Downgrade programado. Tu plan cambiará al inicio del siguiente ciclo de facturación.',
      });
    });
  });

  // ── getSubscriptionDetail ─────────────────────────────────────────────
  describe('getSubscriptionDetail', () => {
    it('devuelve inactive cuando no hay suscripción', async () => {
      const { service, db } = buildDeps();
      db.query.mockResolvedValue({ rowCount: 0, rows: [] });

      const result = await service.getSubscriptionDetail({ userId: 'u1' });
      expect(result).toEqual({
        active: false,
        subscriptionId: '',
        planId: '',
        planNombre: '',
        maxPerfiles: 0,
        calidadVideo: '',
        estado: '',
        iniciadoEn: 0,
        proximoCobroEn: 0,
        planPendienteId: '',
        planPendienteNombre: '',
        errorMessage: 'Sin suscripción',
      });
    });

    it('mapea la suscripción activa con plan pendiente', async () => {
      const { service, db } = buildDeps();
      const iniciado = new Date('2025-06-01T00:00:00.000Z');
      const proximo = new Date('2025-07-01T00:00:00.000Z');
      db.query.mockResolvedValue({
        rowCount: 1,
        rows: [
          {
            suscripcion_id: 'sub-1',
            plan_id: 'plan-1',
            plan_nombre: 'Basico',
            max_perfiles: 3,
            calidad_video: 'HD',
            estado: 'activa',
            iniciado_en: iniciado,
            proximo_cobro_en: proximo,
            plan_pendiente_id: 'plan-2',
            plan_pendiente_nombre: 'Premium',
          },
        ],
      });

      const result = await service.getSubscriptionDetail({ userId: 'u1' });
      expect(result.active).toBe(true);
      expect(result.subscriptionId).toBe('sub-1');
      expect(result.planNombre).toBe('Basico');
      expect(result.maxPerfiles).toBe(3);
      expect(result.calidadVideo).toBe('HD');
      expect(result.estado).toBe('activa');
      expect(result.iniciadoEn).toBe(iniciado.getTime());
      expect(result.proximoCobroEn).toBe(proximo.getTime());
      expect(result.planPendienteId).toBe('plan-2');
      expect(result.planPendienteNombre).toBe('Premium');
      expect(result.errorMessage).toBe('');
    });

    it('marca active=false cuando estado es pendiente_cancelacion', async () => {
      const { service, db } = buildDeps();
      db.query.mockResolvedValue({
        rowCount: 1,
        rows: [
          {
            suscripcion_id: 'sub-1',
            plan_id: 'plan-1',
            plan_nombre: 'Basico',
            max_perfiles: 3,
            calidad_video: 'HD',
            estado: 'pendiente_cancelacion',
            iniciado_en: new Date('2025-06-01T00:00:00.000Z'),
            proximo_cobro_en: null,
            plan_pendiente_id: null,
            plan_pendiente_nombre: null,
          },
        ],
      });

      const result = await service.getSubscriptionDetail({ userId: 'u1' });
      expect(result.active).toBe(false);
      expect(result.estado).toBe('pendiente_cancelacion');
      expect(result.proximoCobroEn).toBe(0);
      expect(result.planPendienteId).toBe('');
      expect(result.planPendienteNombre).toBe('');
    });
  });

  // ── getSubscriptionAuditLog ───────────────────────────────────────────
  describe('getSubscriptionAuditLog', () => {
    it('consulta sin filtros y mapea los registros', async () => {
      const { service, db } = buildDeps();
      db.query.mockImplementation(async (sql: string) => {
        if (sql.startsWith('SELECT COUNT(*)')) {
          return { rowCount: 1, rows: [{ total: '2' }] };
        }
        if (sql.startsWith('SELECT id, creado_en')) {
          return {
            rowCount: 2,
            rows: [
              {
                id: 'a1',
                creado_en: new Date('2025-06-15T00:00:00.000Z'),
                accion: 'CREATE',
                suscripcion_id: 'sub-1',
                usuario_id: 'u1',
                estado_anterior: '',
                estado_nuevo: 'activa',
                detalle: JSON.stringify({ plan_nombre: 'Basico' }),
              },
              {
                id: 'a2',
                creado_en: new Date('2025-06-16T00:00:00.000Z'),
                accion: 'CHANGE_PLAN',
                suscripcion_id: 'sub-1',
                usuario_id: 'u1',
                estado_anterior: 'activa',
                estado_nuevo: 'activa',
                detalle: JSON.stringify({
                  plan_nombre_anterior: 'Basico',
                  plan_nombre_nuevo: 'Premium',
                }),
              },
            ],
          };
        }
        throw new Error(`Unexpected: ${sql}`);
      });

      const result = await service.getSubscriptionAuditLog({});
      expect(result.success).toBe(true);
      expect(result.total).toBe(2);
      expect(result.data).toHaveLength(2);
      expect(result.data[0].accion).toBe('CREATE');
      expect(result.data[0].detalle).toBe('Plan asignado: Basico');
      expect(result.data[0].timestamp).toBe(new Date('2025-06-15T00:00:00.000Z').toISOString());
      expect(result.data[1].detalle).toBe('Cambio de plan: Basico → Premium');
    });

    it('aplica filtros accion, desde y hasta', async () => {
      const { service, db } = buildDeps();
      const capturedParams: unknown[][] = [];
      db.query.mockImplementation(async (sql: string, params?: unknown[]) => {
        if (params) capturedParams.push(params);
        if (sql.startsWith('SELECT COUNT(*)')) {
          return { rowCount: 1, rows: [{ total: '0' }] };
        }
        if (sql.startsWith('SELECT id, creado_en')) {
          return { rowCount: 0, rows: [] };
        }
        throw new Error(`Unexpected: ${sql}`);
      });

      await service.getSubscriptionAuditLog({
        accion: 'CANCEL',
        desde: '2025-01-01',
        hasta: '2025-12-31',
        page: 2,
        limit: 10,
      });

      const countParams = capturedParams[0];
      expect(countParams).toEqual(['CANCEL', '2025-01-01', '2025-12-31 23:59:59.999']);

      const dataParams = capturedParams[1];
      expect(dataParams).toEqual(['CANCEL', '2025-01-01', '2025-12-31 23:59:59.999', 10, 10]);
    });

    it('formatea detalle para acciones CANCEL, EXPIRE y REACTIVATE', async () => {
      const { service, db } = buildDeps();
      db.query.mockImplementation(async (sql: string) => {
        if (sql.startsWith('SELECT COUNT(*)')) {
          return { rowCount: 1, rows: [{ total: '3' }] };
        }
        if (sql.startsWith('SELECT id, creado_en')) {
          return {
            rowCount: 3,
            rows: [
              {
                id: 'a1',
                creado_en: '2025-06-15T00:00:00.000Z',
                accion: 'CANCEL',
                suscripcion_id: 'sub-1',
                usuario_id: 'u1',
                estado_anterior: '',
                estado_nuevo: '',
                detalle: '{}',
              },
              {
                id: 'a2',
                creado_en: '2025-06-16T00:00:00.000Z',
                accion: 'EXPIRE',
                suscripcion_id: 'sub-1',
                usuario_id: 'u1',
                estado_anterior: '',
                estado_nuevo: '',
                detalle: '{}',
              },
              {
                id: 'a3',
                creado_en: '2025-06-17T00:00:00.000Z',
                accion: 'REACTIVATE',
                suscripcion_id: 'sub-1',
                usuario_id: 'u1',
                estado_anterior: '',
                estado_nuevo: '',
                detalle: '{}',
              },
            ],
          };
        }
        throw new Error(`Unexpected: ${sql}`);
      });

      const result = await service.getSubscriptionAuditLog({});
      expect(result.data[0].detalle).toBe('Suscripción cancelada');
      expect(result.data[1].detalle).toBe('Suscripción vencida');
      expect(result.data[2].detalle).toBe('Suscripción reactivada');
    });

    it('devuelve detalle raw cuando no se puede parsear el JSON', async () => {
      const { service, db } = buildDeps();
      db.query.mockImplementation(async (sql: string) => {
        if (sql.startsWith('SELECT COUNT(*)')) {
          return { rowCount: 1, rows: [{ total: '1' }] };
        }
        if (sql.startsWith('SELECT id, creado_en')) {
          return {
            rowCount: 1,
            rows: [
              {
                id: 'a1',
                creado_en: '2025-06-15T00:00:00.000Z',
                accion: 'CREATE',
                suscripcion_id: 'sub-1',
                usuario_id: 'u1',
                estado_anterior: '',
                estado_nuevo: '',
                detalle: 'not-a-json',
              },
            ],
          };
        }
        throw new Error(`Unexpected: ${sql}`);
      });

      const result = await service.getSubscriptionAuditLog({});
      expect(result.data[0].detalle).toBe('not-a-json');
    });

    it('devuelve string vacío cuando detalle está vacío', async () => {
      const { service, db } = buildDeps();
      db.query.mockImplementation(async (sql: string) => {
        if (sql.startsWith('SELECT COUNT(*)')) {
          return { rowCount: 1, rows: [{ total: '1' }] };
        }
        if (sql.startsWith('SELECT id, creado_en')) {
          return {
            rowCount: 1,
            rows: [
              {
                id: 'a1',
                creado_en: '2025-06-15T00:00:00.000Z',
                accion: 'CREATE',
                suscripcion_id: 'sub-1',
                usuario_id: 'u1',
                estado_anterior: '',
                estado_nuevo: '',
                detalle: '',
              },
            ],
          };
        }
        throw new Error(`Unexpected: ${sql}`);
      });

      const result = await service.getSubscriptionAuditLog({});
      expect(result.data[0].detalle).toBe('');
    });

    it('usa defaults del JSON parse (plan_id cuando no hay plan_nombre)', async () => {
      const { service, db } = buildDeps();
      db.query.mockImplementation(async (sql: string) => {
        if (sql.startsWith('SELECT COUNT(*)')) {
          return { rowCount: 1, rows: [{ total: '1' }] };
        }
        if (sql.startsWith('SELECT id, creado_en')) {
          return {
            rowCount: 1,
            rows: [
              {
                id: 'a1',
                creado_en: '2025-06-15T00:00:00.000Z',
                accion: 'CREATE',
                suscripcion_id: 'sub-1',
                usuario_id: 'u1',
                estado_anterior: '',
                estado_nuevo: '',
                detalle: JSON.stringify({ plan_id: 'plan-x' }),
              },
            ],
          };
        }
        throw new Error(`Unexpected: ${sql}`);
      });

      const result = await service.getSubscriptionAuditLog({});
      expect(result.data[0].detalle).toBe('Plan asignado: plan-x');
    });

    it('devuelve detalle raw para acciones desconocidas', async () => {
      const { service, db } = buildDeps();
      db.query.mockImplementation(async (sql: string) => {
        if (sql.startsWith('SELECT COUNT(*)')) {
          return { rowCount: 1, rows: [{ total: '1' }] };
        }
        if (sql.startsWith('SELECT id, creado_en')) {
          return {
            rowCount: 1,
            rows: [
              {
                id: 'a1',
                creado_en: '2025-06-15T00:00:00.000Z',
                accion: 'UNKNOWN',
                suscripcion_id: 'sub-1',
                usuario_id: 'u1',
                estado_anterior: '',
                estado_nuevo: '',
                detalle: JSON.stringify({ foo: 'bar' }),
              },
            ],
          };
        }
        throw new Error(`Unexpected: ${sql}`);
      });

      const result = await service.getSubscriptionAuditLog({});
      expect(result.data[0].detalle).toBe('{"foo":"bar"}');
    });

    it('usa unknown en formato cuando no hay plan_id ni plan_nombre en CREATE', async () => {
      const { service, db } = buildDeps();
      db.query.mockImplementation(async (sql: string) => {
        if (sql.startsWith('SELECT COUNT(*)')) {
          return { rowCount: 1, rows: [{ total: '1' }] };
        }
        if (sql.startsWith('SELECT id, creado_en')) {
          return {
            rowCount: 1,
            rows: [
              {
                id: 'a1',
                creado_en: '2025-06-15T00:00:00.000Z',
                accion: 'CREATE',
                suscripcion_id: 'sub-1',
                usuario_id: 'u1',
                estado_anterior: '',
                estado_nuevo: '',
                detalle: '{}',
              },
            ],
          };
        }
        throw new Error(`Unexpected: ${sql}`);
      });

      const result = await service.getSubscriptionAuditLog({});
      expect(result.data[0].detalle).toBe('Plan asignado: desconocido');
    });

    it('usa unknown en formato CHANGE_PLAN cuando no hay datos', async () => {
      const { service, db } = buildDeps();
      db.query.mockImplementation(async (sql: string) => {
        if (sql.startsWith('SELECT COUNT(*)')) {
          return { rowCount: 1, rows: [{ total: '1' }] };
        }
        if (sql.startsWith('SELECT id, creado_en')) {
          return {
            rowCount: 1,
            rows: [
              {
                id: 'a1',
                creado_en: '2025-06-15T00:00:00.000Z',
                accion: 'CHANGE_PLAN',
                suscripcion_id: 'sub-1',
                usuario_id: 'u1',
                estado_anterior: '',
                estado_nuevo: '',
                detalle: '{}',
              },
            ],
          };
        }
        throw new Error(`Unexpected: ${sql}`);
      });

      const result = await service.getSubscriptionAuditLog({});
      expect(result.data[0].detalle).toBe('Cambio de plan: desconocido → desconocido');
    });

    it('usa total=0 cuando count no devuelve rows', async () => {
      const { service, db } = buildDeps();
      db.query.mockImplementation(async (sql: string) => {
        if (sql.startsWith('SELECT COUNT(*)')) {
          return { rowCount: 0, rows: [] };
        }
        if (sql.startsWith('SELECT id, creado_en')) {
          return { rowCount: 0, rows: [] };
        }
        throw new Error(`Unexpected: ${sql}`);
      });

      const result = await service.getSubscriptionAuditLog({});
      expect(result.total).toBe(0);
    });
  });
});
