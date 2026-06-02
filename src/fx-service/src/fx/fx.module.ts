import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { FxService } from './fx.service';
import { FxController } from './fx.controller';
import { CacheService } from './cache.service';

@Module({
  imports: [HttpModule],
  controllers: [FxController],
  providers: [FxService, CacheService],
  exports: [FxService],
})
export class FxModule {}
