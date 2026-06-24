import {
  Controller,
  Get,
  Param,
  Query,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { FxClientService } from '../services/fx-client.service';

@Controller('fx-service')
export class FxClientController {
  constructor(private readonly fxClientService: FxClientService) {}

  @Get('exchange-rate/:from/:to')
  async getExchangeRate(@Param('from') from: string, @Param('to') to: string) {
    try {
      return await this.fxClientService.getExchangeRate(from, to);
    } catch (err: any) {
      throw new HttpException(
        err.message || 'Error obteniendo tasa de cambio',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  @Get('multiple-rates/:base')
  async getMultipleRates(
    @Param('base') base: string,
    @Query('targets') targets: string,
  ) {
    if (!targets) {
      throw new HttpException(
        'Se requiere el parametro targets (ej: EUR,MXN,GTQ)',
        HttpStatus.BAD_REQUEST,
      );
    }

    const targetList = targets
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (targetList.length === 0) {
      throw new HttpException(
        'Se requiere al menos una moneda objetivo',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      return await this.fxClientService.getMultipleRates(base, targetList);
    } catch (err: any) {
      throw new HttpException(
        err.message || 'Error obteniendo tasas multiples',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  @Get('convert')
  async convertAmount(
    @Query('from') from: string,
    @Query('to') to: string,
    @Query('amount') amount: string,
  ) {
    if (!from || !to) {
      throw new HttpException(
        'Se requieren los parametros from y to',
        HttpStatus.BAD_REQUEST,
      );
    }

    if (!amount) {
      throw new HttpException(
        'Se requiere el parametro amount',
        HttpStatus.BAD_REQUEST,
      );
    }

    const amountNum = parseFloat(amount);

    if (isNaN(amountNum) || amountNum <= 0) {
      throw new HttpException(
        'El parametro amount debe ser un numero mayor a 0',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      return await this.fxClientService.convertAmount(from, to, amountNum);
    } catch (err: any) {
      throw new HttpException(
        err.message || 'Error convirtiendo monto',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }
}
