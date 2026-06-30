import { Controller, Get, HttpException, HttpStatus, Query, Req, Res, Headers, Inject } from '@nestjs/common';
import type { Response, Request } from 'express';
import * as http from 'http';
import * as https from 'https';
import { SubscriptionClientService } from '../subscription-client/services/subscription-client.service.js';

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'qtv_session';

@Controller('download')
export class DownloadController {
  constructor(
    @Inject(SubscriptionClientService)
    private readonly subscriptions: SubscriptionClientService,
  ) {}

  @Get('proxy')
  async proxyVideo(
    @Query('url') url: string,
    @Headers('authorization') authorization: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    if (!url) {
      return res.status(400).json({ error: 'url parameter is required' });
    }

    const userId = this.extractUserId(req, authorization);
    const isPremium = await this.subscriptions.isPremium(userId);
    if (!isPremium) {
      throw new HttpException(
        'Solo los usuarios Premium pueden descargar contenido',
        HttpStatus.FORBIDDEN,
      );
    }

    const decodedUrl = decodeURIComponent(url);
    const parsedUrl = new URL(decodedUrl);
    const transport = parsedUrl.protocol === 'https:' ? https : http;

    const proxyHeaders: Record<string, string> = {
      'User-Agent': 'QuetxalTV-Download-Proxy/1.0',
    };
    if (req.headers.range) {
      proxyHeaders['Range'] = req.headers.range as string;
    }

    const proxyReq = transport.get(
      decodedUrl,
      { headers: proxyHeaders, timeout: 30000 },
      (proxyRes) => {
        const statusCode = proxyRes.statusCode ?? 200;
        res.status(statusCode);

        const forwardHeaders = [
          'content-type',
          'content-length',
          'content-range',
          'accept-ranges',
          'cache-control',
          'etag',
          'last-modified',
        ] as const;

        for (const header of forwardHeaders) {
          const value = proxyRes.headers[header];
          if (value) {
            res.setHeader(header, Array.isArray(value) ? value.join(', ') : value);
          }
        }

        res.setHeader('Access-Control-Allow-Origin', '*');
        proxyRes.pipe(res);
      },
    );

    proxyReq.on('error', (err) => {
      console.error('Download proxy error:', err.message);
      if (!res.headersSent) {
        res.status(502).json({ error: 'Error al obtener el video del origen' });
      }
    });
  }

  private extractUserId(request: Request, authorization: string): string {
    const token = this.extractToken(request, authorization);
    try {
      const payload = JSON.parse(
        Buffer.from(token.split('.')[1], 'base64url').toString(),
      );
      if (!payload.sub) throw new Error('Sin claim sub');
      return payload.sub as string;
    } catch {
      throw new HttpException(
        'Token inválido o expirado',
        HttpStatus.UNAUTHORIZED,
      );
    }
  }

  private extractToken(request: Request, authorization = ''): string {
    const bearerToken = this.tryExtractBearerToken(authorization);
    if (bearerToken) {
      return bearerToken;
    }

    const cookies = this.parseCookies(request.headers.cookie || '');
    const cookieToken = cookies[SESSION_COOKIE_NAME];
    if (!cookieToken) {
      throw new HttpException(
        'Se requiere token de sesión',
        HttpStatus.UNAUTHORIZED,
      );
    }

    return cookieToken;
  }

  private tryExtractBearerToken(authorization = ''): string | null {
    const [scheme, token] = authorization.split(' ');
    if (scheme === 'Bearer' && token) {
      return token;
    }

    return null;
  }

  private parseCookies(cookieHeader: string): Record<string, string> {
    return cookieHeader
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .reduce<Record<string, string>>((cookies, entry) => {
        const separatorIndex = entry.indexOf('=');
        if (separatorIndex === -1) {
          return cookies;
        }

        const key = entry.slice(0, separatorIndex).trim();
        const value = decodeURIComponent(
          entry.slice(separatorIndex + 1).trim(),
        );
        cookies[key] = value;
        return cookies;
      }, {});
  }
}
