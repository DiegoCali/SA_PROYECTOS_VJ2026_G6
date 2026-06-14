import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { CatalogClientModule } from '../catalog-client/catalog-client.module';
import { AuthClientModule } from '../auth-client/auth-client.module';

@Module({
  imports: [CatalogClientModule, AuthClientModule],
  controllers: [AdminController],
})
export class AdminModule {}
