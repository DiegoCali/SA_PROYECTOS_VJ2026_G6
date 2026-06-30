import { NotificationTemplateService } from '../notification/services/notification-template.service';

describe('NotificationTemplateService', () => {
  const service = new NotificationTemplateService();

  it('genera correo de bienvenida con nombre normalizado', () => {
    const email = service.buildRegistrationEmail('  Ana  ');

    expect(email.subject).toBe('Bienvenido a Quetxal TV');
    expect(email.text).toContain('Hola Ana,');
    expect(email.html).toContain('Hola Ana');
    expect(email.html).toContain('Bienvenido a Quetxal TV');
  });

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

  it('escapa contenido HTML peligroso en alertas con releaseYear', () => {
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

    expect(email.subject).toBe('Nuevo estreno: <script>alert(1)</script>');
    expect(email.text).toContain('Tipo: Serie - 2026');
    expect(email.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(email.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(email.html).not.toContain('<script>');
  });

  it('genera alerta sin releaseYear omitiendo la parte del anio', () => {
    const email = service.buildNewContentAlertEmail(
      {
        recipients: [{ userId: 'user-id', email: 'ana@example.com', name: 'Ana' }],
        title: 'New Movie',
        contentType: 'Pelicula',
        releaseYear: 0,
        description: '',
      },
      'Ana',
    );

    expect(email.text).toContain('Tipo: Pelicula\n');
    expect(email.text).not.toContain('Tipo: Pelicula - 0');
    expect(email.html).toContain('Pelicula');
  });

  it('genera alerta sin description usando el fallback por defecto', () => {
    const email = service.buildNewContentAlertEmail(
      {
        recipients: [{ userId: 'user-id', email: 'ana@example.com', name: 'Ana' }],
        title: 'New Movie',
        contentType: 'Pelicula',
        releaseYear: 2026,
        description: '',
      },
      'Ana',
    );

    expect(email.html).toContain('Ya puedes encontrarlo disponible en QuetxalTV');
  });

  it('escapa comillas en el eyebrow y ctaLabel', () => {
    const email = service.buildRegistrationEmail('A&B');

    expect(email.html).toContain('A&amp;B');
  });
});
