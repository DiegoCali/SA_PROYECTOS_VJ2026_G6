import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { FxController } from './controllers/fx.controller';
import { CacheService } from './services/cache.service';
import { FxService } from './services/fx.service';

@Module({
  imports: [HttpModule],
  controllers: [FxController],
  providers: [FxService, CacheService],
  exports: [FxService],
})
export class FxModule {}
