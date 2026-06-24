import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AuthClientService } from '../auth-client/services/auth-client.service';

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'qtv_session';

@Injectable()
export class AdminAuthService {
  constructor(private readonly authClientService: AuthClientService) {}

  async requireAdmin(request: Request, authorization = '') {
    const token = this.extractToken(request, authorization);
    const session = await this.authClientService.validateToken(token);

    if (!session.isValid) {
      throw new HttpException(
        'Token inválido o expirado',
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (session.rol !== 'ADMIN') {
      throw new HttpException(
        'Acceso denegado: se requiere rol de administrador',
        HttpStatus.FORBIDDEN,
      );
    }

    return { sub: session.userId, rol: session.rol };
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
