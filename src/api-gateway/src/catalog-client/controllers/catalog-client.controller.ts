import {
  Body,
  Controller,
  Get,
  Headers,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { CatalogClientService } from '../services/catalog-client.service.js';
import { AuthClientService } from '../../auth-client/services/auth-client.service';
import type { Request } from 'express';

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'qtv_session';

@Controller()
export class CatalogClientController {
  constructor(
    private readonly catalogClientService: CatalogClientService,
    private readonly authClientService: AuthClientService,
  ) {}

  @Get('search/genres')
  async getGenres(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
  ): Promise<object> {
    const userId = this.extractUserId(request, authorization);
    const response = await this.catalogClientService.getGenres();
    if (!response.success) {
      throw new HttpException(
        'Error al obtener géneros',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    return response;
  }

  @Get('search/filters')
  async getFilters(): Promise<object> {
    return this.catalogClientService.getFilters();
  }

  @Get('search/content')
  async searchContent(
    @Query('q') q: string,
    @Query('tipo') tipo?: string,
    @Query('genero') genero?: string,
    @Query('anio_desde') anio_desde?: number,
    @Query('anio_hasta') anio_hasta?: number,
  ): Promise<object> {
    return this.catalogClientService.searchContent(
      q,
      tipo,
      genero,
      anio_desde,
      anio_hasta,
    );
  }

  @Get('content/:id')
  async getContentDetail(@Param('id') id: string): Promise<object> {
    return this.catalogClientService.getContentDetail(id);
  }

  @Post('content/:id/parental-check')
  async checkParentalAccess(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('id') id: string,
    @Body() body: { pin?: string },
  ): Promise<object> {
    const token = this.extractToken(request, authorization);
    const content = await this.catalogClientService.getContentDetail(id);

    if (!content?.success || !content.data) {
      throw new HttpException('Contenido no encontrado', HttpStatus.NOT_FOUND);
    }

    const response = await this.authClientService.checkParentalAccess(
      token,
      content.data.clasificacion_edad || '',
      body.pin || '',
    );

    if (!response.success) {
      throw new HttpException(
        response.errorMessage || 'Control parental rechazado',
        HttpStatus.BAD_REQUEST,
      );
    }

    return response;
  }

  private extractBearerToken(authorization = ''): string {
    const [scheme, token] = authorization.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new HttpException(
        'Se requiere token Bearer',
        HttpStatus.UNAUTHORIZED,
      );
    }
    return token;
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
