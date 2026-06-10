import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as NestMicroservices from '@nestjs/microservices';
import { Observable, firstValueFrom, timeout } from 'rxjs';

type ClientGrpc = NestMicroservices.ClientGrpc;

interface AuthServiceGrpc {
  getUser(request: { userId: string }): Observable<{ userId: string; name: string; email: string; errorMessage: string }>;
}

@Injectable()
export class AuthClientService implements OnModuleInit {
  private readonly logger = new Logger(AuthClientService.name);
  private authGrpc?: AuthServiceGrpc;

  constructor(
    @Inject('AUTH_SERVICE') private readonly client: ClientGrpc,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit() {
    this.authGrpc = this.client.getService<AuthServiceGrpc>('AuthService');
  }

  async getUser(userId: string): Promise<{ name: string; email: string } | null> {
    if (!this.configService.get<boolean>('authService.enabled') || !this.authGrpc) {
      return null;
    }

    try {
      const result = await firstValueFrom(
        this.authGrpc.getUser({ userId }).pipe(timeout(3000)),
      );
      if (result.errorMessage || !result.name || !result.email) {
        this.logger.warn(`auth-service: ${result.errorMessage || 'Datos de usuario incompletos'}`);
        return null;
      }
      return { name: result.name, email: result.email };
    } catch (error) {
      this.logger.warn(`auth-service no disponible: ${(error as Error).message}`);
      return null;
    }
  }
}
