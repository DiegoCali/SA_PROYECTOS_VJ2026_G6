import { Module } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { MailService } from '../mail/mail.service';
import { NotificationController } from './notification.controller';
import { NotificationRepository } from './notification.repository';
import { NotificationService } from './notification.service';
import { NotificationTemplateService } from './notification-template.service';
import { NotificationValidationService } from './notification-validation.service';
import { NotificationWorkflowService } from './notification-workflow.service';

@Module({
  controllers: [NotificationController],
  providers: [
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
