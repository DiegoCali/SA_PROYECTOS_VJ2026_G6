/**
 * NestJS LoggerService adapter that forwards every record to the
 * shared JSON logger. Once `app.useLogger(new JsonNestLogger())` is
 * invoked, every internal Nest log (route resolution, request
 * lifecycle, errors) is emitted as a one-line JSON document.
 *
 * @see ./logger for the underlying logger implementation.
 */
import { LoggerService, LogLevel } from '@nestjs/common';
import { logger } from './logger';

type OurLevel = 'debug' | 'info' | 'warn' | 'error';

export class JsonNestLogger implements LoggerService {
  log(message: unknown, context?: string): void {
    this.forward('info', message, context);
  }
  error(message: unknown, trace?: string, context?: string): void {
    const fields: Record<string, unknown> = {};
    if (trace) {
      fields.trace = trace;
    }
    this.forward('error', message, context, fields);
  }
  warn(message: unknown, context?: string): void {
    this.forward('warn', message, context);
  }
  debug(message: unknown, context?: string): void {
    this.forward('debug', message, context);
  }
  verbose(message: unknown, context?: string): void {
    this.forward('debug', message, context);
  }
  fatal(message: unknown, context?: string): void {
    this.forward('error', message, context);
  }
  setLogLevels?(levels: LogLevel[]): void {
    // not used; filtering happens via the underlying logger's LOG_LEVEL env.
  }

  private forward(
    level: OurLevel,
    message: unknown,
    context?: string,
    extra: Record<string, unknown> = {},
  ): void {
    if (context) {
      logger.setContext(context);
    }
    if (message instanceof Error) {
      logger[level](message.message, { ...extra, err: message });
      return;
    }
    if (typeof message === 'string') {
      logger[level](message, extra);
      return;
    }
    logger[level](String(message), extra);
  }
}
