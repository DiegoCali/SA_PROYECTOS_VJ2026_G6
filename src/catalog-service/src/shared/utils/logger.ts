export enum LogLevel {
    DEBUG = 'DEBUG',
    INFO = 'INFO',
    WARN = 'WARN',
    ERROR = 'ERROR'
}

export class Logger {
    private static formatMessage(level: LogLevel, message: string, meta?: any): string {
        const timestamp = new Date().toISOString();
        const metaStr = meta ? ` ${JSON.stringify(meta)}` : '';
        return `[${timestamp}] [${level}] ${message}${metaStr}`;
    }

    static debug(message: string, meta?: any): void {
        console.debug(this.formatMessage(LogLevel.DEBUG, message, meta));
    }

    static info(message: string, meta?: any): void {
        console.info(this.formatMessage(LogLevel.INFO, message, meta));
    }

    static warn(message: string, meta?: any): void {
        console.warn(this.formatMessage(LogLevel.WARN, message, meta));
    }

    static error(message: string, meta?: any): void {
        console.error(this.formatMessage(LogLevel.ERROR, message, meta));
    }
}