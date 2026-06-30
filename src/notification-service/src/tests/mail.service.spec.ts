import { ConfigService } from '@nestjs/config';
import { MailService } from '../mail/mail.service';

jest.mock('nodemailer', () => {
  const sendMail = jest.fn().mockResolvedValue({ messageId: 'mail-1' });
  const createTransport = jest.fn(() => ({ sendMail }));
  return {
    __esModule: true,
    default: { createTransport },
    createTransport,
    __sendMail: sendMail,
  };
});

const buildConfig = (overrides: Record<string, unknown> = {}) =>
  ({
    get: jest.fn((key: string) => overrides[key]),
  }) as unknown as ConfigService;

const getMocked = () => jest.requireMock('nodemailer') as {
  createTransport: jest.Mock;
  __sendMail: jest.Mock;
};

describe('MailService', () => {
  beforeEach(() => {
    const mocked = getMocked();
    mocked.createTransport.mockClear();
    mocked.__sendMail.mockClear();
    mocked.__sendMail.mockResolvedValue({ messageId: 'mail-1' });
  });

  it('lanza error si no hay remitente configurado', async () => {
    const service = new MailService(buildConfig());

    await expect(
      service.send({
        to: 'user@example.com',
        subject: 's',
        text: 't',
        html: '<p>t</p>',
      }),
    ).rejects.toThrow('SMTP_FROM es requerido');

    const mocked = getMocked();
    expect(mocked.createTransport).not.toHaveBeenCalled();
  });

  it('lanza error si faltan host, usuario o password', async () => {
    const service = new MailService(
      buildConfig({
        'smtp.from': 'noreply@example.com',
        'smtp.host': '',
        'smtp.user': '',
        'smtp.password': '',
      }),
    );

    await expect(
      service.send({ to: 'x', subject: 's', text: 't', html: 'h' }),
    ).rejects.toThrow('host, usuario y password son requeridos');

    const mocked = getMocked();
    expect(mocked.createTransport).not.toHaveBeenCalled();
  });

  it('crea el transporter con la configuracion completa y reusa la instancia', async () => {
    const config = buildConfig({
      'smtp.from': 'noreply@example.com',
      'smtp.host': 'smtp.example.com',
      'smtp.port': 587,
      'smtp.secure': false,
      'smtp.user': 'user',
      'smtp.password': 'pass',
      'smtp.connectionTimeout': 5000,
      'smtp.greetingTimeout': 5000,
      'smtp.socketTimeout': 5000,
    });
    const service = new MailService(config);

    await service.send({ to: 'a', subject: 's', text: 't', html: 'h' });
    await service.send({ to: 'b', subject: 's2', text: 't2', html: 'h2' });

    const mocked = getMocked();
    expect(mocked.createTransport).toHaveBeenCalledTimes(1);
    expect(mocked.createTransport).toHaveBeenCalledWith({
      host: 'smtp.example.com',
      port: 587,
      secure: false,
      auth: { user: 'user', pass: 'pass' },
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 5000,
    });

    expect(mocked.__sendMail).toHaveBeenCalledTimes(2);
    expect(mocked.__sendMail).toHaveBeenNthCalledWith(1, {
      from: 'noreply@example.com',
      to: 'a',
      subject: 's',
      text: 't',
      html: 'h',
    });
  });

  it('propaga errores del transporter', async () => {
    const mocked = getMocked();
    mocked.__sendMail.mockRejectedValueOnce(new Error('smtp-down'));

    const service = new MailService(
      buildConfig({
        'smtp.from': 'noreply@example.com',
        'smtp.host': 'smtp.example.com',
        'smtp.port': 587,
        'smtp.user': 'user',
        'smtp.password': 'pass',
      }),
    );

    await expect(
      service.send({ to: 'a', subject: 's', text: 't', html: 'h' }),
    ).rejects.toThrow('smtp-down');
  });
});
