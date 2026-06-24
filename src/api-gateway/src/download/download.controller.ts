import { Controller, Get, Query, Req, Res } from '@nestjs/common';
import type { Response, Request } from 'express';
import * as http from 'http';
import * as https from 'https';

@Controller('download')
export class DownloadController {
  @Get('proxy')
  proxyVideo(@Query('url') url: string, @Req() req: Request, @Res() res: Response) {
    if (!url) {
      return res.status(400).json({ error: 'url parameter is required' });
    }

    const decodedUrl = decodeURIComponent(url);
    const parsedUrl = new URL(decodedUrl);
    const transport = parsedUrl.protocol === 'https:' ? https : http;

    const headers: Record<string, string> = {
      'User-Agent': 'QuetxalTV-Download-Proxy/1.0',
    };
    if (req.headers.range) {
      headers['Range'] = req.headers.range as string;
    }

    const proxyReq = transport.get(
      decodedUrl,
      { headers, timeout: 30000 },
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
}
