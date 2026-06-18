import { SubscriptionController } from '../subscription/controllers/subscription.controller.js';
import { SubscriptionService } from '../subscription/services/subscription.service.js';

describe('subscription-service', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  const buildService = () => {
    const db = {
      query: jest.fn(),
      transaction: jest.fn(),
    };
    const fxClient = {
      convertAmount: jest.fn(),
    };
    const notificationClient = {
      sendPurchaseReceipt: jest.fn(),
    };

    const service = new SubscriptionService(db as never, fxClient as never, notificationClient as never);
    return { service, db, fxClient, notificationClient };
  };

  it('devuelve la suscripcion activa si ya existe', async () => {
    const { service, db } = buildService();
    jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue({
      suscripcion_id: 'sub-1',
      plan_id: 'plan-basic',
      max_perfiles: 3,
      proximo_cobro_en: new Date('2026-01-01T00:00:00.000Z'),
    });

    await expect(service.ensureAccountSubscription({ userId: 'user-1' })).resolves.toEqual({
      active: true,
      subscriptionId: 'sub-1',
      planId: 'plan-basic',
      maxProfiles: 3,
      errorMessage: '',
    });
    expect(db.query).not.toHaveBeenCalled();
  });

  it('crea una nueva suscripcion basica cuando no existe', async () => {
    const { service, db } = buildService();
    jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue(null);
    db.query.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT id, max_perfiles FROM planes WHERE nombre = 'Basico' AND activo = true LIMIT 1")) {
        return { rowCount: 1, rows: [{ id: 'plan-basic', max_perfiles: 3 }] };
      }

      if (sql.includes('INSERT INTO suscripciones')) {
        return { rowCount: 1, rows: [{ id: 'sub-1' }] };
      }

      throw new Error(`Unexpected sql: ${sql}`);
    });

    await expect(service.ensureAccountSubscription({ userId: 'user-1' })).resolves.toEqual({
      active: true,
      subscriptionId: 'sub-1',
      planId: 'plan-basic',
      maxProfiles: 3,
      errorMessage: '',
    });
  });

  it('devuelve planes en USD sin conversion', async () => {
    const { service, db, fxClient } = buildService();
    db.query.mockResolvedValue({
      rowCount: 1,
      rows: [
        { id: 'plan-1', nombre: 'Basico', descripcion: 'Plan', precio_monto: 10, codigo_moneda: 'USD', max_perfiles: 3, calidad_video: 'HD', activo: true },
      ],
    });

    await expect(service.getPlans({ currency: 'usd' })).resolves.toEqual({
      plans: [
        { id: 'plan-1', nombre: 'Basico', descripcion: 'Plan', precioMonto: 10, codigoMoneda: 'USD', maxPerfiles: 3, calidadVideo: 'HD', activo: true },
      ],
      currency: 'USD',
      isFallbackCurrency: false,
      isFromCache: false,
    });
    expect(fxClient.convertAmount).not.toHaveBeenCalled();
  });

  it('rechaza processPayment si el plan no existe', async () => {
    const { service, db } = buildService();
    db.query.mockResolvedValue({ rowCount: 0, rows: [] });

    await expect(
      service.processPayment({
        userId: 'user-1',
        planId: 'missing',
        currency: 'USD',
        cardNumber: '4111111111111111',
        cardHolder: 'Ana',
        expiryMonth: '12',
        expiryYear: '2030',
      }),
    ).resolves.toEqual({
      success: false,
      subscriptionId: '',
      paymentId: '',
      amountPaid: 0,
      currency: 'USD',
      errorMessage: 'Plan no encontrado',
    });
  });

  it('programa downgrade y actualiza la suscripcion', async () => {
    const { service, db } = buildService();
    jest.spyOn<any, any>(service as never, 'getActiveSuscripcion').mockResolvedValue({
      suscripcion_id: 'sub-1',
      plan_id: 'plan-premium',
      max_perfiles: 5,
      proximo_cobro_en: new Date('2026-01-01T00:00:00.000Z'),
    });

    db.query.mockImplementation(async (sql: string) => {
      if (sql.includes('SELECT id, precio_monto FROM planes WHERE id = $1 AND activo = true')) {
        return { rowCount: 1, rows: [{ id: 'plan-basic', precio_monto: 10 }] };
      }

      if (sql.includes('SELECT precio_monto FROM planes WHERE id = $1')) {
        return { rowCount: 1, rows: [{ precio_monto: 20 }] };
      }

      if (sql.includes('UPDATE suscripciones SET plan_pendiente_id = $1 WHERE id = $2')) {
        return { rowCount: 1, rows: [] };
      }

      throw new Error(`Unexpected sql: ${sql}`);
    });

    await expect(service.changePlan({ userId: 'user-1', newPlanId: 'plan-basic' })).resolves.toEqual({
      success: true,
      message: 'Downgrade programado. Tu plan cambiará al inicio del siguiente ciclo de facturación.',
    });
  });
});

describe('SubscriptionController', () => {
  it('delega en el servicio de subscription', async () => {
    const subscriptionService = {
      getPlans: jest.fn().mockResolvedValue({ plans: [] }),
      ensureAccountSubscription: jest.fn().mockResolvedValue({ active: true }),
      getAccountSubscriptionStatus: jest.fn().mockResolvedValue({ active: true }),
      processPayment: jest.fn().mockResolvedValue({ success: true }),
      cancelSubscription: jest.fn().mockResolvedValue({ success: true }),
      changePlan: jest.fn().mockResolvedValue({ success: true }),
      getSubscriptionDetail: jest.fn().mockResolvedValue({ active: true }),
    };

    const controller = new SubscriptionController(subscriptionService as never);
    await expect(controller.getPlans({ currency: 'USD' })).resolves.toEqual({ plans: [] });
    expect(subscriptionService.getPlans).toHaveBeenCalledWith({ currency: 'USD' });
  });
});