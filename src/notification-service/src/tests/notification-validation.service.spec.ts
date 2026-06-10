import { NotificationValidationService } from '../notification/services/notification-validation.service';

describe('NotificationValidationService', () => {
    const service = new NotificationValidationService();

    it('normaliza destinatarios', () => {
        expect(
            service.normalizeRecipient({
                userId: ' user-id ',
                email: ' USER@EXAMPLE.COM ',
                name: ' Ana ',
            }),
        ).toEqual({ userId: 'user-id', email: 'user@example.com', name: 'Ana' });
    });

    it('valida correo invalido', () => {
        expect(
            service.validateRecipient({
                userId: 'user-id',
                email: 'correo-invalido',
                name: 'Ana',
            }),
        ).toBe('El correo destino es invalido');
    });

    it('valida recibo incompleto', () => {
        const request = service.normalizePurchaseReceipt({
            userId: 'user-id',
            email: 'user@example.com',
            name: 'Ana',
            planName: '',
            amountPaid: 0,
            currency: 'gtq',
            paymentId: '',
        });

        expect(service.validatePurchaseReceipt(request)).toBe('El nombre del plan es requerido');
    });

    it('valida alerta sin titulo', () => {
        expect(
            service.validateNewContent({
                recipients: [{ userId: 'user-id', email: 'user@example.com', name: 'Ana' }],
                title: '',
                contentType: 'Pelicula',
                releaseYear: 2026,
                description: '',
            }),
        ).toBe('El titulo del contenido es requerido');
    });
});
