import { Body, Controller, Get, Headers, HttpException, HttpStatus, Post, Query } from '@nestjs/common';
import { SubscriptionClientService } from './subscription-client.service.js';

@Controller()
export class SubscriptionClientController {
  constructor(private readonly subscriptionClientService: SubscriptionClientService) {}

  // ── Público: no requiere autenticación ───────────────────────────────────

  @Get('plans')
  async getPlans(@Query('currency') currency = 'USD'): Promise<object> {
    try {
      return await this.subscriptionClientService.getPlans(currency);
    } catch (error) {
      throw new HttpException((error as Error).message || 'Error al obtener planes', HttpStatus.SERVICE_UNAVAILABLE);
    }
  }

  // ── Protegido: requiere JWT ───────────────────────────────────────────────

  @Post('subscriptions/pay')
  async pay(
    @Headers('authorization') authorization: string,
    @Body() body: {
      plan_id: string;
      currency?: string;
      card_number: string;
      card_holder: string;
      expiry_month: string;
      expiry_year: string;
    },
  ): Promise<object> {
    const userId = this.extractUserId(authorization);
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
      throw new HttpException(response.errorMessage || 'Error al procesar el pago', HttpStatus.BAD_REQUEST);
    }
    return response;
  }

  @Get('subscriptions/status')
  async getStatus(@Headers('authorization') authorization: string): Promise<object> {
    const userId = this.extractUserId(authorization);
    return this.subscriptionClientService.getStatus(userId);
  }

  @Get('subscriptions/detail')
  async getDetail(@Headers('authorization') authorization: string): Promise<object> {
    const userId = this.extractUserId(authorization);
    return this.subscriptionClientService.getDetail(userId);
  }

  @Post('subscriptions/cancel')
  async cancel(@Headers('authorization') authorization: string): Promise<object> {
    const userId = this.extractUserId(authorization);
    const response = await this.subscriptionClientService.cancel(userId);
    if (!response.success) {
      throw new HttpException(response.message || 'No se pudo cancelar', HttpStatus.BAD_REQUEST);
    }
    return response;
  }

  @Post('subscriptions/change-plan')
  async changePlan(
    @Headers('authorization') authorization: string,
    @Body() body: { new_plan_id: string },
  ): Promise<object> {
    const userId = this.extractUserId(authorization);
    const response = await this.subscriptionClientService.changePlan(userId, body.new_plan_id);
    if (!response.success) {
      throw new HttpException(response.message || 'No se pudo cambiar el plan', HttpStatus.BAD_REQUEST);
    }
    return response;
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  private extractBearerToken(authorization = ''): string {
    const [scheme, token] = authorization.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new HttpException('Se requiere token Bearer', HttpStatus.UNAUTHORIZED);
    }
    return token;
  }

  private extractUserId(authorization: string): string {
    const token = this.extractBearerToken(authorization);
    try {
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
      if (!payload.sub) throw new Error('Sin claim sub');
      return payload.sub as string;
    } catch {
      throw new HttpException('Token inválido o expirado', HttpStatus.UNAUTHORIZED);
    }
  }
}
