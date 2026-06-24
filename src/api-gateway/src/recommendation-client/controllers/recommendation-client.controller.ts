import { Controller, Get, Headers, HttpException, HttpStatus, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { RecommendationClientService } from '../services/recommendation-client.service';

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'qtv_session';

@Controller()
export class RecommendationClientController {
  constructor(private readonly recommendationClientService: RecommendationClientService) {}

  @Get('recommendations')
  async getRecommendations(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Query('limit') limit?: string,
  ) {
    const payload = this.extractAuthPayload(request, authorization);
    const profileId = this.requireActiveProfileId(payload);
    const parsedLimit = limit ? parseInt(limit, 10) : 10;
    const response = await this.recommendationClientService.getRecommendations(
      profileId,
      Math.min(Math.max(parsedLimit, 1), 50),
    );
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  private unwrap<T extends { success?: boolean; errorMessage?: string }>(response: T, failureStatus: HttpStatus): T {
    if (response.success === false) {
      throw new HttpException(response.errorMessage || 'Operación rechazada', failureStatus);
    }
    return response;
  }

  private requireActiveProfileId(payload: { activeProfileId?: string }) {
    if (!payload.activeProfileId) {
      throw new HttpException('Debes seleccionar un perfil activo', HttpStatus.BAD_REQUEST);
    }
    return payload.activeProfileId;
  }

  private extractAuthPayload(request: Request, authorization = ''): { sub?: string; activeProfileId?: string } {
    const token = this.extractToken(request, authorization);
    try {
      return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) as {
        sub?: string;
        activeProfileId?: string;
      };
    } catch {
      throw new HttpException('Token inválido o expirado', HttpStatus.UNAUTHORIZED);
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
      throw new HttpException('Se requiere token de sesión', HttpStatus.UNAUTHORIZED);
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
        const value = decodeURIComponent(entry.slice(separatorIndex + 1).trim());
        cookies[key] = value;
        return cookies;
      }, {});
  }
}
