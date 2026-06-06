import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';

export interface SendMailInput {
  to: string;
  subject: string;
  text: string;
  html: string;
}

@Injectable()
export class MailService {
  private transporter?: Transporter;

  constructor(private readonly configService: ConfigService) {}

  async send(input: SendMailInput): Promise<void> {
    const from = this.configService.get<string>('smtp.from');

    if (!from) {
      throw new Error('Configuracion SMTP incompleta: SMTP_FROM es requerido');
    }

    await this.getTransporter().sendMail({
      from,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
  }

  private getTransporter(): Transporter {
    if (this.transporter) {
      return this.transporter;
    }

    const host = this.configService.get<string>('smtp.host');
    const port = this.configService.get<number>('smtp.port');
    const secure = this.configService.get<boolean>('smtp.secure');
    const user = this.configService.get<string>('smtp.user');
    const password = this.configService.get<string>('smtp.password');

    if (!host || !user || !password) {
      throw new Error('Configuracion SMTP incompleta: host, usuario y password son requeridos');
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user,
        pass: password,
      },
      connectionTimeout: this.configService.get<number>('smtp.connectionTimeout'),
      greetingTimeout: this.configService.get<number>('smtp.greetingTimeout'),
      socketTimeout: this.configService.get<number>('smtp.socketTimeout'),
    });

    return this.transporter;
  }
}
