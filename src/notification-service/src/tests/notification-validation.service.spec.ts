import { NotificationValidationService } from '../notification/services/notification-validation.service';

describe('NotificationValidationService', () => {
  const service = new NotificationValidationService();

  describe('normalizeRecipient', () => {
    it('normaliza destinatarios con trim y lowercase', () => {
      expect(
        service.normalizeRecipient({
          userId: ' user-id ',
          email: ' USER@EXAMPLE.COM ',
          name: ' Ana ',
        }),
      ).toEqual({ userId: 'user-id', email: 'user@example.com', name: 'Ana' });
    });

    it('retorna campos vacios cuando la entrada es undefined', () => {
      expect(
        service.normalizeRecipient(undefined as unknown as Parameters<typeof service.normalizeRecipient>[0]),
      ).toEqual({ userId: '', email: '', name: '' });
    });
  });

  describe('normalizePurchaseReceipt', () => {
    it('completa campos faltantes con defaults y normaliza currency', () => {
      const result = service.normalizePurchaseReceipt({
        userId: ' user-1 ',
        email: ' USER@EXAMPLE.COM ',
        name: ' Ana ',
        planName: ' Premium ',
        amountPaid: 0,
        currency: 'gtq',
        paymentId: ' pay-1 ',
      });

      expect(result).toEqual({
        userId: 'user-1',
        email: 'user@example.com',
        name: 'Ana',
        planName: 'Premium',
        amountPaid: 0,
        currency: 'GTQ',
        paymentId: 'pay-1',
      });
    });

    it('usa USD por defecto si currency es vacio y amountPaid toma el numero real', () => {
      const result = service.normalizePurchaseReceipt({
        userId: 'u',
        email: 'e@e.com',
        name: 'n',
        planName: 'p',
        amountPaid: 50,
        currency: '',
        paymentId: 'pay',
      });

      expect(result.currency).toBe('USD');
      expect(result.amountPaid).toBe(50);
    });
  });

  describe('normalizeNewContentAlert', () => {
    it('normaliza cada destinatario y completa defaults', () => {
      const result = service.normalizeNewContentAlert({
        recipients: [
          { userId: ' u1 ', email: ' A@E.COM ', name: ' Ana ' },
        ],
        title: ' Title ',
        contentType: '  ',
        releaseYear: 2026,
        description: ' desc ',
      });

      expect(result.title).toBe('Title');
      expect(result.contentType).toBe('Contenido');
      expect(result.description).toBe('desc');
      expect(result.recipients[0]).toEqual({
        userId: 'u1',
        email: 'a@e.com',
        name: 'Ana',
      });
    });

    it('maneja recipients undefined y campos faltantes', () => {
      const result = service.normalizeNewContentAlert({
        recipients: undefined as unknown as [],
        title: '',
        contentType: '',
        releaseYear: 0,
        description: '',
      });

      expect(result.recipients).toEqual([]);
      expect(result.title).toBe('');
      expect(result.contentType).toBe('Contenido');
      expect(result.releaseYear).toBe(0);
      expect(result.description).toBe('');
    });
  });

  describe('validateRecipient', () => {
    it('retorna error si falta userId', () => {
      expect(
        service.validateRecipient({ userId: '', email: 'a@b.com', name: 'A' }),
      ).toBe('El usuario_id es requerido');
    });

    it('retorna error si el email esta vacio', () => {
      expect(
        service.validateRecipient({ userId: 'u', email: '', name: 'A' }),
      ).toBe('El correo destino es invalido');
    });

    it('retorna error si el email no es valido', () => {
      expect(
        service.validateRecipient({ userId: 'u', email: 'no-es-correo', name: 'A' }),
      ).toBe('El correo destino es invalido');
    });

    it('retorna error si falta el nombre', () => {
      expect(
        service.validateRecipient({ userId: 'u', email: 'a@b.com', name: '' }),
      ).toBe('El nombre del destinatario es requerido');
    });

    it('retorna string vacio para un destinatario valido', () => {
      expect(
        service.validateRecipient({ userId: 'u', email: 'a@b.com', name: 'A' }),
      ).toBe('');
    });
  });

  describe('validatePurchaseReceipt', () => {
    it('delega al validar destinatario primero', () => {
      const result = service.normalizePurchaseReceipt({
        userId: '',
        email: 'a@b.com',
        name: 'A',
        planName: 'Premium',
        amountPaid: 100,
        currency: 'USD',
        paymentId: 'pay',
      });

      expect(service.validatePurchaseReceipt(result)).toBe('El usuario_id es requerido');
    });

    it('retorna error si falta planName', () => {
      const result = service.normalizePurchaseReceipt({
        userId: 'u',
        email: 'a@b.com',
        name: 'A',
        planName: '',
        amountPaid: 100,
        currency: 'USD',
        paymentId: 'pay',
      });

      expect(service.validatePurchaseReceipt(result)).toBe('El nombre del plan es requerido');
    });

    it('retorna error si amountPaid es 0 o negativo', () => {
      const result = service.normalizePurchaseReceipt({
        userId: 'u',
        email: 'a@b.com',
        name: 'A',
        planName: 'Premium',
        amountPaid: 0,
        currency: 'USD',
        paymentId: 'pay',
      });

      expect(service.validatePurchaseReceipt(result)).toBe('El monto pagado es requerido');
    });

    it('retorna error si falta paymentId', () => {
      const result = service.normalizePurchaseReceipt({
        userId: 'u',
        email: 'a@b.com',
        name: 'A',
        planName: 'Premium',
        amountPaid: 100,
        currency: 'USD',
        paymentId: '',
      });

      expect(service.validatePurchaseReceipt(result)).toBe('El identificador del pago es requerido');
    });

    it('retorna string vacio para recibo valido', () => {
      const result = service.normalizePurchaseReceipt({
        userId: 'u',
        email: 'a@b.com',
        name: 'A',
        planName: 'Premium',
        amountPaid: 100,
        currency: 'USD',
        paymentId: 'pay',
      });

      expect(service.validatePurchaseReceipt(result)).toBe('');
    });
  });

  describe('validateNewContent', () => {
    it('retorna error si no hay destinatarios', () => {
      expect(
        service.validateNewContent({
          recipients: [],
          title: 't',
          contentType: 'Serie',
          releaseYear: 2026,
          description: '',
        }),
      ).toBe('Debe incluir al menos un destinatario');
    });

    it('retorna error si falta el titulo', () => {
      expect(
        service.validateNewContent({
          recipients: [{ userId: 'u', email: 'a@b.com', name: 'A' }],
          title: '',
          contentType: 'Serie',
          releaseYear: 2026,
          description: '',
        }),
      ).toBe('El titulo del contenido es requerido');
    });

    it('retorna error si falta el tipo de contenido', () => {
      expect(
        service.validateNewContent({
          recipients: [{ userId: 'u', email: 'a@b.com', name: 'A' }],
          title: 't',
          contentType: '',
          releaseYear: 2026,
          description: '',
        }),
      ).toBe('El tipo de contenido es requerido');
    });

    it('retorna string vacio para alerta valida', () => {
      expect(
        service.validateNewContent({
          recipients: [{ userId: 'u', email: 'a@b.com', name: 'A' }],
          title: 't',
          contentType: 'Serie',
          releaseYear: 2026,
          description: '',
        }),
      ).toBe('');
    });
  });
});
