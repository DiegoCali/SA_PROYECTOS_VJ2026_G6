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

describe('DownloadController — branches', () => {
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

  it('proxyVideo: statusCode undefined cae a 200', async () => {
    const res = buildResponse();
    (http.get as jest.Mock).mockImplementation(
      (_url: string, _opts: unknown, cb: (r: PassThrough) => void) => {
        const proxyRes = buildProxyResponse();
        (proxyRes as unknown as { statusCode: number | undefined }).statusCode =
          undefined;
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
        expect((res as unknown as { status: jest.Mock }).status).toHaveBeenCalledWith(200);
        resolve(null);
      });
    });
  });

  it('proxyVideo: headers con valor undefined se omiten (value truthy check)', async () => {
    const res = buildResponse();
    (http.get as jest.Mock).mockImplementation(
      (_url: string, _opts: unknown, cb: (r: PassThrough) => void) => {
        const proxyRes = buildProxyResponse({
          etag: undefined,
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
        const setHeaderMock = (res as unknown as { setHeader: jest.Mock }).setHeader;
        const etagCalls = setHeaderMock.mock.calls.filter(
          (c) => c[0] === 'etag',
        );
        expect(etagCalls).toHaveLength(0);
        resolve(null);
      });
    });
  });

  it('proxyVideo: statusCode 0 se copia literal', async () => {
    const res = buildResponse();
    (http.get as jest.Mock).mockImplementation(
      (_url: string, _opts: unknown, cb: (r: PassThrough) => void) => {
        const proxyRes = buildProxyResponse();
        (proxyRes as unknown as { statusCode: number }).statusCode = 0;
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
        expect((res as unknown as { status: jest.Mock }).status).toHaveBeenCalledWith(0);
        resolve(null);
      });
    });
  });
});
