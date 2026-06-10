import { Body, Controller, Get, Headers, HttpException, HttpStatus, Logger, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { HistoryClientService } from '../services/history-client.service.js';

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'qtv_session';

@Controller()
export class HistoryClientController {
  private readonly logger = new Logger(HistoryClientController.name);

  constructor(private readonly historyClientService: HistoryClientService) {}

  @Get('history/progress/:contentId')
  async getPlaybackProgress(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('contentId') contentId: string,
    @Query('episodioId') episodioId?: string,
  ) {
    this.logger.log(`getPlaybackProgress: contentId=${contentId}, episodioId=${episodioId || '-'}`);
    const payload = this.extractAuthPayload(request, authorization);
    this.logger.log(`extractAuthPayload: sub=${payload.sub}, activeProfileId=${payload.activeProfileId || '-'}`);
    const profileId = this.requireActiveProfileId(payload);
    // Convert episode number string to UUID (frontend sends "1","2" not UUID)
    const episodioUuid = episodioId && isNaN(parseInt(episodioId, 10))
      ? episodioId
      : (episodioId ? `00000000-0000-0000-0000-00000000000${episodioId}` : undefined);

    try {
      const response = await this.historyClientService.getPlaybackProgress(profileId, contentId, episodioUuid);
      return response;
    } catch (error) {
      throw new HttpException('Error al obtener progreso', HttpStatus.BAD_GATEWAY);
    }
  }

  @Get('history/recent')
  async listRecentHistory(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Query('limit') limit?: number,
  ) {
    const payload = this.extractAuthPayload(request, authorization);
    const profileId = this.requireActiveProfileId(payload);
    try {
      const response = await this.historyClientService.listRecentHistory(profileId, limit ?? 20);
      return response;
    } catch (error) {
      throw new HttpException('Error al obtener historial', HttpStatus.BAD_GATEWAY);
    }
  }

  @Post('history/progress/:contentId')
  async saveProgress(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('contentId') contentId: string,
    @Query('episodioId') episodioId?: string,
    @Body() body?: { progresoSegundos?: number; duracionTotalSegundos?: number; completado?: boolean },
  ) {
    this.logger.log(`saveProgress: contentId=${contentId}, body=${JSON.stringify(body)}`);
    const payload = this.extractAuthPayload(request, authorization);
    this.logger.log(`extractAuthPayload: sub=${payload.sub}, activeProfileId=${payload.activeProfileId || '-'}`);
    const profileId = this.requireActiveProfileId(payload);

    // Convert episode number string to valid UUID (frontend sends "1","2" not UUID)
    const episodioUuid = episodioId && isNaN(parseInt(episodioId, 10))
      ? episodioId
      : (episodioId ? `00000000-0000-0000-0000-00000000${episodioId.toString().padStart(4, '0')}` : undefined);

    try {
      const response = await this.historyClientService.saveProgress(
        profileId,
        contentId,
        body?.progresoSegundos ?? 0,
        body?.duracionTotalSegundos ?? 0,
        body?.completado ?? false,
        episodioUuid,
      );
      return response;
    } catch (error) {
      throw new HttpException('Error al guardar progreso', HttpStatus.BAD_GATEWAY);
    }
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
