import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { DatabaseService } from '../database/database.service';
import { MailService } from '../mail/mail.service';
import { NotificationController } from './controllers/notification.controller';
import { AuthClientService } from './services/auth-client.service';
import { NotificationRepository } from './repositories/notification.repository';
import { NotificationService } from './services/notification.service';
import { NotificationTemplateService } from './services/notification-template.service';
import { NotificationValidationService } from './services/notification-validation.service';
import { NotificationWorkflowService } from './services/notification-workflow.service';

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
