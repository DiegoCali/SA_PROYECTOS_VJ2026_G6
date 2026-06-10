import { Injectable } from '@nestjs/common';
import { EmailContent, NewContentAlertRequest, PurchaseReceiptRequest } from '../entities/types';

@Injectable()
export class NotificationTemplateService {
  buildRegistrationEmail(name: string): EmailContent {
    const displayName = name.trim();
    const subject = 'Bienvenido a Quetxal TV';
    const text = [
      `Hola ${displayName},`,
      '',
      'Tu cuenta en Quetxal TV fue registrada exitosamente.',
      'Ya puedes iniciar sesion y crear tus perfiles para empezar a ver peliculas y series.',
      '',
      'Equipo Quetxal TV',
    ].join('\n');
    const html = this.buildEmailLayout({
      eyebrow: 'Cuenta creada',
      title: 'Bienvenido a Quetxal TV',
      intro: `Hola ${this.escapeHtml(displayName)}, tu cuenta fue registrada exitosamente.`,
      body: [
        'Ya puedes iniciar sesion, elegir tu plan y crear perfiles para tu familia.',
        'Gracias por ser parte de QuetxalTV.',
      ],
      ctaLabel: 'Explorar catalogo',
    });

    return { subject, text, html };
  }

  buildPurchaseReceiptEmail(request: PurchaseReceiptRequest): EmailContent {
    const subject = 'Recibo de compra Quetxal TV';
    const amount = this.formatMoney(request.amountPaid, request.currency);
    const text = [
      `Hola ${request.name},`,
      '',
      `Recibimos tu pago del plan ${request.planName}.`,
      `Monto: ${amount}`,
      `ID de pago: ${request.paymentId}`,
      '',
      'Tu suscripcion se encuentra activa.',
      '',
      'Equipo Quetxal TV',
    ].join('\n');
    const html = this.buildEmailLayout({
      eyebrow: 'Pago confirmado',
      title: 'Tu suscripcion esta activa',
      intro: `Hola ${this.escapeHtml(request.name)}, recibimos tu pago correctamente.`,
      body: [
        `Plan: <strong>${this.escapeHtml(request.planName)}</strong>`,
        `Monto: <strong>${this.escapeHtml(amount)}</strong>`,
        `ID de pago: <span style="font-family: monospace;">${this.escapeHtml(request.paymentId)}</span>`,
      ],
      ctaLabel: 'Continuar viendo',
    });

    return { subject, text, html };
  }

  buildNewContentAlertEmail(
    request: NewContentAlertRequest,
    recipientName: string,
  ): EmailContent {
    const contentLabel = request.releaseYear
      ? `${request.contentType} - ${request.releaseYear}`
      : request.contentType;
    const subject = `Nuevo estreno: ${request.title}`;
    const text = [
      `Hola ${recipientName},`,
      '',
      `Ya esta disponible ${request.title}.`,
      `Tipo: ${contentLabel}`,
      request.description,
      '',
      'Equipo Quetxal TV',
    ]
      .filter(Boolean)
      .join('\n');
    const html = this.buildEmailLayout({
      eyebrow: 'Nuevo estreno',
      title: this.escapeHtml(request.title),
      intro: `Hola ${this.escapeHtml(recipientName)}, agregamos nuevo contenido al catalogo.`,
      body: [
        `<strong>${this.escapeHtml(contentLabel)}</strong>`,
        this.escapeHtml(request.description || 'Ya puedes encontrarlo disponible en QuetxalTV.'),
      ],
      ctaLabel: 'Ver novedades',
    });

    return { subject, text, html };
  }

  private buildEmailLayout(input: {
    eyebrow: string;
    title: string;
    intro: string;
    body: string[];
    ctaLabel: string;
  }): string {
    const bodyItems = input.body
      .map(
        (item) =>
          `<p style="margin: 0 0 12px; color: #3d3c4f; font-size: 15px; line-height: 1.6;">${item}</p>`,
      )
      .join('');

    return [
      '<!doctype html>',
      '<html>',
      '<body style="margin:0; padding:0; background:#f8f7fa; font-family: Arial, Helvetica, sans-serif; color:#3d3c4f;">',
      '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8f7fa; padding:24px 12px;">',
      '<tr><td align="center">',
      '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px; background:#ffffff; border:1px solid #cec9d9; border-radius:16px; overflow:hidden;">',
      '<tr><td style="padding:28px 28px 20px; background:linear-gradient(135deg,#8a79ab,#e6a5b8);">',
      '<div style="display:inline-block; width:36px; height:36px; border-radius:10px; background:rgba(255,255,255,.22); text-align:center; line-height:36px; color:#fff; font-weight:700;">▶</div>',
      '<div style="margin-top:16px; color:#f8f7fa; font-size:22px; font-weight:700;">Quetxal<span style="color:#f0c88d;">TV</span></div>',
      '</td></tr>',
      '<tr><td style="padding:28px;">',
      `<div style="margin:0 0 10px; color:#8a79ab; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.08em;">${this.escapeHtml(input.eyebrow)}</div>`,
      `<h1 style="margin:0 0 14px; color:#3d3c4f; font-size:28px; line-height:1.15;">${input.title}</h1>`,
      `<p style="margin:0 0 18px; color:#6b6880; font-size:16px; line-height:1.6;">${input.intro}</p>`,
      bodyItems,
      `<div style="display:inline-block; margin-top:12px; padding:12px 18px; border-radius:999px; background:#8a79ab; color:#f8f7fa; font-size:14px; font-weight:700;">${this.escapeHtml(input.ctaLabel)}</div>`,
      '</td></tr>',
      '<tr><td style="padding:18px 28px; background:#f1eff5; color:#6b6880; font-size:12px; line-height:1.5;">',
      'Este correo fue generado automaticamente por QuetxalTV. Si no esperabas esta notificacion, puedes ignorarla.',
      '</td></tr>',
      '</table>',
      '</td></tr>',
      '</table>',
      '</body>',
      '</html>',
    ].join('');
  }

  private formatMoney(amount: number, currency: string): string {
    return `${currency} ${amount.toFixed(2)}`;
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}
