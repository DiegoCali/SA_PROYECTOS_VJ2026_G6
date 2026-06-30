import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { RatingClientService } from '../services/rating-client.service';

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'qtv_session';

@Controller()
export class RatingClientController {
  constructor(private readonly ratingClientService: RatingClientService) {}

  @Post('ratings/:contentId')
  async upsertRating(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('contentId') contentId: string,
    @Body() body: { stars?: number; recommended?: boolean; value?: number },
  ) {
    const payload = this.extractAuthPayload(request, authorization);
    const profileId = this.requireActiveProfileId(payload);
    const stars = body.stars ?? body.value;
    const response = await this.ratingClientService.upsertRating(
      profileId,
      contentId,
      stars,
      body.recommended,
    );
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Get('ratings')
  async listProfileRatings(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
  ) {
    const payload = this.extractAuthPayload(request, authorization);
    const profileId = this.requireActiveProfileId(payload);
    const response = await this.ratingClientService.listProfileRatings(profileId);
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Get('ratings/:contentId/me')
  async getMyRating(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('contentId') contentId: string,
  ) {
    const payload = this.extractAuthPayload(request, authorization);
    const profileId = this.requireActiveProfileId(payload);
    const response = await this.ratingClientService.getProfileRating(
      profileId,
      contentId,
    );
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Get('ratings/:contentId/summary')
  async getSummary(@Param('contentId') contentId: string) {
    const response =
      await this.ratingClientService.getContentSummary(contentId);
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Get('ratings/:contentId/average')
  async getAverage(@Param('contentId') contentId: string) {
    const response = this.unwrap(
      await this.ratingClientService.getContentSummary(contentId),
      HttpStatus.BAD_REQUEST,
    );
    return {
      contentId: response.summary?.contentId || contentId,
      average: response.summary?.averageStars || 0,
      recommendationPercentage: response.summary?.recommendationPercentage || 0,
    };
  }

  @Get('ratings/:contentId/count')
  async getCount(@Param('contentId') contentId: string) {
    const response = this.unwrap(
      await this.ratingClientService.getContentSummary(contentId),
      HttpStatus.BAD_REQUEST,
    );
    return {
      contentId: response.summary?.contentId || contentId,
      count: response.summary?.ratingsCount || 0,
      recommendationsCount: response.summary?.recommendationsCount || 0,
    };
  }

  @Delete('ratings/:contentId')
  async deleteRating(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('contentId') contentId: string,
  ) {
    const payload = this.extractAuthPayload(request, authorization);
    const profileId = this.requireActiveProfileId(payload);
    const response = await this.ratingClientService.deleteRating(
      profileId,
      contentId,
    );
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  private unwrap<T extends { success?: boolean; errorMessage?: string }>(
    response: T,
    failureStatus: HttpStatus,
  ): T {
    if (response.success === false) {
      throw new HttpException(
        response.errorMessage || 'Operación rechazada',
        failureStatus,
      );
    }

    return response;
  }

  private requireActiveProfileId(payload: { activeProfileId?: string }) {
    if (!payload.activeProfileId) {
      throw new HttpException(
        'Debes seleccionar un perfil activo',
        HttpStatus.BAD_REQUEST,
      );
    }

    return payload.activeProfileId;
  }

  private extractAuthPayload(
    request: Request,
    authorization = '',
  ): { sub?: string; activeProfileId?: string } {
    const token = this.extractToken(request, authorization);

    try {
      return JSON.parse(
        Buffer.from(token.split('.')[1], 'base64url').toString(),
      ) as {
        sub?: string;
        activeProfileId?: string;
      };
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
