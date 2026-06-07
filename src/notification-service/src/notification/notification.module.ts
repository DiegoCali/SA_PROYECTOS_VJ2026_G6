import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { DatabaseService } from '../database/database.service';
import { MailService } from '../mail/mail.service';
import { AuthClientService } from './auth-client.service';
import { NotificationController } from './notification.controller';
import { NotificationRepository } from './notification.repository';
import { NotificationService } from './notification.service';
import { NotificationTemplateService } from './notification-template.service';
import { NotificationValidationService } from './notification-validation.service';
import { NotificationWorkflowService } from './notification-workflow.service';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: 'AUTH_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => ({
          transport: Transport.GRPC,
          options: {
            package: 'auth',
            protoPath: join(__dirname, '..', 'proto', 'auth.proto'),
            url: `${configService.get<string>('authService.host')}:${configService.get<number>('authService.port')}`,
          },
        }),
      },
    ]),
  ],
  controllers: [NotificationController],
  providers: [
    AuthClientService,
    DatabaseService,
    MailService,
    NotificationRepository,
    NotificationService,
    NotificationTemplateService,
    NotificationValidationService,
    NotificationWorkflowService,
  ],
})
export class NotificationModule {}
