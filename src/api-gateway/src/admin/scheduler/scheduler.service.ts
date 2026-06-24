import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CatalogClientService } from '../../catalog-client/services/catalog-client.service';

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(private readonly catalogClientService: CatalogClientService) {}

  @Cron('* * * * *')
  async publishScheduledContent() {
    try {
      const result = await this.catalogClientService.publishScheduledContent(
        undefined,
        undefined,
      );
      if (result.affected_count > 0) {
        this.logger.log(
          `Auto-publicados ${result.affected_count} contenido(s) programado(s)`,
        );
      }
    } catch (error) {
      this.logger.error('Error en cron de publicación automática:', error);
    }
  }
}
