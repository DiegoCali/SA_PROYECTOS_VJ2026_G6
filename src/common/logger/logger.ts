/**
 * Lightweight JSON logger that emits one-line records compatible with
 * Filebeat + Logstash ingestion. Designed to be a drop-in replacement
 * for the default NestJS Logger / console.log so that downstream
 * services can ingest structured logs without depending on
 * `nestjs-pino` (which is not in the project today).
 *
 * Usage:
 *
 *   import { logger } from './common/logger/logger';
 *   logger.setContext('AuthService');
 *   logger.info('user registered', { userId: 'u1' });
 *   logger.error('login failed', { email });
 *
 * Output (stdout, single JSON line per call):
 *
 *   {"ts":"2026-06-26T15:30:00.000Z","level":"info","msg":"user
 *   registered","context":"AuthService","service":"api-gateway","userId":"u1"}
 */

type Level = 'debug' | 'info' | 'warn' | 'error';

const LEVELS: Record<Level, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const ENV_LEVEL: Level = (process.env.LOG_LEVEL as Level) || 'info';

const SERVICE_NAME =
  process.env.SERVICE_NAME ||
  process.env.npm_package_name ||
  'quetxal-service';

const HOSTNAME = process.env.HOSTNAME || require('os').hostname();

class JsonLogger {
  private context = 'App';
  private minLevel = LEVELS[ENV_LEVEL] ?? LEVELS.info;

  setContext(context: string): void {
    this.context = context;
  }

  withContext(context: string): JsonLogger {
    const child = new JsonLogger();
    child.context = context;
    child.minLevel = this.minLevel;
    return child;
  }

  debug(msg: string, fields: Record<string, unknown> = {}): void {
    this.emit('debug', msg, fields);
  }

  info(msg: string, fields: Record<string, unknown> = {}): void {
    this.emit('info', msg, fields);
  }

  warn(msg: string, fields: Record<string, unknown> = {}): void {
    this.emit('warn', msg, fields);
  }

  error(msg: string, fields: Record<string, unknown> = {}): void {
    this.emit('error', msg, fields);
  }

  private emit(level: Level, msg: string, fields: Record<string, unknown>): void {
    if (LEVELS[level] < this.minLevel) {
      return;
    }
    const record = {
      ts: new Date().toISOString(),
      level,
      msg,
      context: this.context,
      service: SERVICE_NAME,
      host: HOSTNAME,
      pid: process.pid,
      ...fields,
    };
    const out = JSON.stringify(record, this.replacer);
    if (level === 'error' || level === 'warn') {
      process.stderr.write(out + '\n');
    } else {
      process.stdout.write(out + '\n');
    }
  }

  private replacer(_key: string, value: unknown): unknown {
    if (value instanceof Error) {
      return {
        name: value.name,
        message: value.message,
        stack: value.stack,
        ...((value as unknown) as Record<string, unknown>),
      };
    }
    return value;
  }
}

export const logger = new JsonLogger();
export { JsonLogger };
