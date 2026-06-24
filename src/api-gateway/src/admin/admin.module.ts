import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { UploadController } from './upload.controller';
import { AdminAuthService } from './admin-auth.service';
import { CatalogClientModule } from '../catalog-client/catalog-client.module';
import { AuthClientModule } from '../auth-client/auth-client.module';
import { NotificationClientModule } from '../notification-client/notification-client.module';
import { SubscriptionClientModule } from '../subscription-client/subscription-client.module';
import { StorageModule } from './storage/storage.module';

@Module({
  imports: [
    CatalogClientModule,
    AuthClientModule,
    NotificationClientModule,
    SubscriptionClientModule,
    StorageModule,
  ],
  controllers: [AdminController, UploadController],
  providers: [AdminAuthService],
})
export class AdminModule {}
