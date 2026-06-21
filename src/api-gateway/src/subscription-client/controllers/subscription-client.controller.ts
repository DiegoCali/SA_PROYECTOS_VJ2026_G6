import {
  Body,
  Controller,
  Get,
  Headers,
  HttpException,
  HttpStatus,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { SubscriptionClientService } from '../services/subscription-client.service.js';
import type { Request } from 'express';

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'qtv_session';

@Controller()
export class SubscriptionClientController {
  constructor(
    private readonly subscriptionClientService: SubscriptionClientService,
  ) {}

  // ── Público: no requiere autenticación ───────────────────────────────────

  @Get('plans')
  async getPlans(@Query('currency') currency = 'USD'): Promise<object> {
    try {
      return await this.subscriptionClientService.getPlans(currency);
    } catch (error) {
      throw new HttpException(
        (error as Error).message || 'Error al obtener planes',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  // ── Protegido: requiere JWT ───────────────────────────────────────────────

  @Post('subscriptions/pay')
  async pay(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Body()
    body: {
      plan_id: string;
      currency?: string;
      card_number: string;
      card_holder: string;
      expiry_month: string;
      expiry_year: string;
    },
  ): Promise<object> {
    const userId = this.extractUserId(request, authorization);
    const response = await this.subscriptionClientService.processPayment(
      userId,
      body.plan_id,
      body.currency || 'USD',
      body.card_number,
      body.card_holder,
      body.expiry_month,
      body.expiry_year,
    );
    if (!response.success) {
      throw new HttpException(
        response.errorMessage || 'Error al procesar el pago',
        HttpStatus.BAD_REQUEST,
      );
    }
    return response;
  }

  @Get('subscriptions/status')
  async getStatus(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
  ): Promise<object> {
    const userId = this.extractUserId(request, authorization);
    return this.subscriptionClientService.getStatus(userId);
  }

  @Get('subscriptions/detail')
  async getDetail(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
  ): Promise<object> {
    const userId = this.extractUserId(request, authorization);
    return this.subscriptionClientService.getDetail(userId);
  }

  @Post('subscriptions/cancel')
  async cancel(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
  ): Promise<object> {
    const userId = this.extractUserId(request, authorization);
    const response = await this.subscriptionClientService.cancel(userId);
    if (!response.success) {
      throw new HttpException(
        response.message || 'No se pudo cancelar',
        HttpStatus.BAD_REQUEST,
      );
    }
    return response;
  }

  @Post('subscriptions/change-plan')
  async changePlan(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Body() body: { new_plan_id: string },
  ): Promise<object> {
    const userId = this.extractUserId(request, authorization);
    const response = await this.subscriptionClientService.changePlan(
      userId,
      body.new_plan_id,
    );
    if (!response.success) {
      throw new HttpException(
        response.message || 'No se pudo cambiar el plan',
        HttpStatus.BAD_REQUEST,
      );
    }
    return response;
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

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
