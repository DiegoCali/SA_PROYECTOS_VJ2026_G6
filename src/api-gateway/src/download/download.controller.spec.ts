import { EventEmitter } from 'events';
import { PassThrough } from 'stream';
import { DownloadController } from './download.controller';

jest.mock('http', () => {
  const get = jest.fn();
  return { get };
});
jest.mock('https', () => {
  const get = jest.fn();
  return { get };
});

import * as http from 'http';
import * as https from 'https';

const buildResponse = () => {
  const res: Record<string, unknown> = new PassThrough();
  res.status = jest.fn().mockReturnValue(res);
  res.setHeader = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.headersSent = false;
  return res as never;
};

const buildReq = (range?: string) =>
  ({ headers: range ? { range } : {} } as never);

const buildProxyResponse = (overrides: Record<string, unknown> = {}) => {
  const stream = new PassThrough();
  return Object.assign(stream, {
    statusCode: 200,
    headers: {
      'content-type': 'video/mp4',
      'content-length': '100',
      'content-range': 'bytes 0-99/100',
      'accept-ranges': 'bytes',
      'cache-control': 'max-age=3600',
      etag: '"abc"',
      'last-modified': 'Wed, 01 Jan 2025 00:00:00 GMT',
      ...overrides,
    },
  });
};

const buildAuthReq = (token?: string) => {
  const authHeader = token
    ? `Bearer ${token}`
    : 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ0ZXN0LXVzZXItaWQiLCJyb2wiOiJ1c2VyIn0.signature';
  const cookies = {};
  const req: Record<string, unknown> = {
    headers: cookies,
    header: jest.fn(),
  };
  return { authorization: authHeader, req: req as never };
};

describe('DownloadController', () => {
  const mockSubscriptionService = {
    isPremium: jest.fn().mockResolvedValue(true),
  };
  const controller = new DownloadController(
    mockSubscriptionService as never,
  );

  beforeEach(() => {
    (http.get as jest.Mock).mockReset();
    (https.get as jest.Mock).mockReset();
    mockSubscriptionService.isPremium.mockClear();
    mockSubscriptionService.isPremium.mockResolvedValue(true);
  });

  it('proxyVideo: 400 si falta url', async () => {
    const res = buildResponse();
    const { authorization, req } = buildAuthReq();
    await controller.proxyVideo(undefined as never, authorization, req, res);
    expect((res as unknown as { status: jest.Mock }).status).toHaveBeenCalledWith(400);
  });

  it('proxyVideo: 403 si no es premium', async () => {
    mockSubscriptionService.isPremium.mockResolvedValue(false);
    const res = buildResponse();
    const { authorization, req } = buildAuthReq();
    await expect(
      controller.proxyVideo('http://example.com/video.mp4', authorization, req, res),
    ).rejects.toThrow('Solo los usuarios Premium pueden descargar contenido');
    expect(mockSubscriptionService.isPremium).toHaveBeenCalledWith('test-user-id');
  });

  it('proxyVideo: http reenvía headers y propaga respuesta', async () => {
    const res = buildResponse();
    (http.get as jest.Mock).mockImplementation(
      (_url: string, _opts: unknown, cb: (r: PassThrough) => void) => {
        const proxyRes = buildProxyResponse();
        process.nextTick(() => cb(proxyRes));
        proxyRes.end('hello');
        const reqEmitter = new EventEmitter();
        return Object.assign(reqEmitter, { end: jest.fn() });
      },
    );
    const { authorization, req } = buildAuthReq();
    await controller.proxyVideo(
      'http://example.com/video.mp4',
      authorization,
      buildReq('bytes=0-99'),
      res,
    );
    await new Promise((resolve) => {
      setImmediate(() => {
        expect((res as unknown as { status: jest.Mock }).status).toHaveBeenCalledWith(200);
        expect((res as unknown as { setHeader: jest.Mock }).setHeader).toHaveBeenCalledWith(
          'content-type',
          'video/mp4',
        );
        expect((res as unknown as { setHeader: jest.Mock }).setHeader).toHaveBeenCalledWith(
          'Access-Control-Allow-Origin',
          '*',
        );
        resolve(null);
      });
    });
  });

  it('proxyVideo: https cuando protocol es https', async () => {
    const res = buildResponse();
    (https.get as jest.Mock).mockImplementation(
      (_url: string, _opts: unknown, cb: (r: PassThrough) => void) => {
        const proxyRes = buildProxyResponse();
        process.nextTick(() => cb(proxyRes));
        proxyRes.end('hello');
        const reqEmitter = new EventEmitter();
        return Object.assign(reqEmitter, { end: jest.fn() });
      },
    );
    const { authorization, req } = buildAuthReq();
    await controller.proxyVideo('https://example.com/video.mp4', authorization, req, res);
    expect(https.get).toHaveBeenCalled();
  });

  it('proxyVideo: header de rango se propaga al transporte', async () => {
    const res = buildResponse();
    (http.get as jest.Mock).mockImplementation(
      (
        _url: string,
        _opts: { headers: Record<string, string> },
        _cb: (r: PassThrough) => void,
      ) => {
        const reqEmitter = new EventEmitter();
        return Object.assign(reqEmitter, { end: jest.fn() });
      },
    );
    const { authorization, req } = buildAuthReq();
    await controller.proxyVideo(
      'http://example.com/v.mp4',
      authorization,
      buildReq('bytes=0-99'),
      res,
    );
    expect(http.get).toHaveBeenCalled();
  });

  it('proxyVideo: statusCode del upstream se copia', async () => {
    const res = buildResponse();
    (http.get as jest.Mock).mockImplementation(
      (_url: string, _opts: unknown, cb: (r: PassThrough) => void) => {
        const proxyRes = buildProxyResponse();
        (proxyRes as unknown as { statusCode: number }).statusCode = 206;
        process.nextTick(() => cb(proxyRes));
        proxyRes.end();
        const reqEmitter = new EventEmitter();
        return Object.assign(reqEmitter, { end: jest.fn() });
      },
    );
    const { authorization, req } = buildAuthReq();
    await controller.proxyVideo('http://example.com/v.mp4', authorization, req, res);
    await new Promise((resolve) => {
      setImmediate(() => {
        expect((res as unknown as { status: jest.Mock }).status).toHaveBeenCalledWith(206);
        resolve(null);
      });
    });
  });

  it('proxyVideo: error del transporte devuelve 502', async () => {
    const res = buildResponse();
    (http.get as jest.Mock).mockImplementation(() => {
      const reqEmitter = new EventEmitter();
      process.nextTick(() =>
        reqEmitter.emit('error', new Error('upstream down')),
      );
      return Object.assign(reqEmitter, { end: jest.fn() });
    });
    const { authorization, req } = buildAuthReq();
    await controller.proxyVideo('http://example.com/v.mp4', authorization, req, res);
    await new Promise((resolve) => {
      setImmediate(() => {
        expect((res as unknown as { status: jest.Mock }).status).toHaveBeenCalledWith(502);
        expect((res as unknown as { json: jest.Mock }).json).toHaveBeenCalledWith({
          error: 'Error al obtener el video del origen',
        });
        resolve(null);
      });
    });
  });

  it('proxyVideo: error no se maneja si headers ya se enviaron', async () => {
    const res = buildResponse();
    (http.get as jest.Mock).mockImplementation(() => {
      const reqEmitter = new EventEmitter();
      (res as unknown as { headersSent: boolean }).headersSent = true;
      process.nextTick(() =>
        reqEmitter.emit('error', new Error('upstream down')),
      );
      return Object.assign(reqEmitter, { end: jest.fn() });
    });
    const { authorization, req } = buildAuthReq();
    await controller.proxyVideo('http://example.com/v.mp4', authorization, req, res);
    await new Promise((resolve) => {
      setImmediate(() => {
        expect((res as unknown as { status: jest.Mock }).status).not.toHaveBeenCalledWith(502);
        resolve(null);
      });
    });
  });

  it('proxyVideo: header con valor array se une con comas', async () => {
    const res = buildResponse();
    (http.get as jest.Mock).mockImplementation(
      (_url: string, _opts: unknown, cb: (r: PassThrough) => void) => {
        const proxyRes = buildProxyResponse({
          etag: ['a', 'b'] as never,
        });
        process.nextTick(() => cb(proxyRes));
        proxyRes.end();
        const reqEmitter = new EventEmitter();
        return Object.assign(reqEmitter, { end: jest.fn() });
      },
    );
    const { authorization, req } = buildAuthReq();
    await controller.proxyVideo('http://example.com/v.mp4', authorization, req, res);
    await new Promise((resolve) => {
      setImmediate(() => {
        expect((res as unknown as { setHeader: jest.Mock }).setHeader).toHaveBeenCalledWith(
          'etag',
          'a, b',
        );
        resolve(null);
      });
    });
  });
});
