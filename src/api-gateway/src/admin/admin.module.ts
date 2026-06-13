import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { CatalogClientModule } from '../catalog-client/catalog-client.module';

@Module({
  imports: [CatalogClientModule],
  controllers: [AdminController],
})
export class AdminModule {}
