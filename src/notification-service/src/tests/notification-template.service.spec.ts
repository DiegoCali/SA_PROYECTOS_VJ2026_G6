import { NotificationTemplateService } from '../notification/services/notification-template.service';

describe('NotificationTemplateService', () => {
    const service = new NotificationTemplateService();

    it('genera recibo de compra con monto y plan', () => {
        const email = service.buildPurchaseReceiptEmail({
            userId: 'user-id',
            email: 'user@example.com',
            name: 'Ana',
            planName: 'Premium',
            amountPaid: 129,
            currency: 'GTQ',
            paymentId: 'pay-123',
        });

        expect(email.subject).toBe('Recibo de compra Quetxal TV');
        expect(email.text).toContain('GTQ 129.00');
        expect(email.html).toContain('Premium');
    });

    it('escapa contenido HTML peligroso en alertas', () => {
        const email = service.buildNewContentAlertEmail(
            {
                recipients: [{ userId: 'user-id', email: 'ana@example.com', name: '<Ana>' }],
                title: '<script>alert(1)</script>',
                contentType: 'Serie',
                releaseYear: 2026,
                description: '<img src=x onerror=alert(1)>',
            },
            '<Ana>',
        );

        expect(email.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
        expect(email.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
        expect(email.html).not.toContain('<script>');
    });
});
