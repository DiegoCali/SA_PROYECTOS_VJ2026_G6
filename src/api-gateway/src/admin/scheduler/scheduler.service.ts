import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CatalogClientService } from '../../catalog-client/services/catalog-client.service';
import { AuthClientService } from '../../auth-client/services/auth-client.service';
import { NotificationClientService } from '../../notification-client/services/notification-client.service';

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    private readonly catalogClientService: CatalogClientService,
    private readonly authClientService: AuthClientService,
    private readonly notificationClientService: NotificationClientService,
  ) {}

  @Cron('* * * * *')
  async publishScheduledContent() {
    try {
      const scheduledContent = await this.getDueScheduledContent();
      const result = await this.catalogClientService.publishScheduledContent(
        undefined,
        undefined,
      );
      if (result.affected_count > 0) {
        this.logger.log(
          `Auto-publicados ${result.affected_count} contenido(s) programado(s)`,
        );
        await this.notifyPublishedContent(scheduledContent);
      }
    } catch (error) {
      this.logger.error('Error en cron de publicación automática:', error);
    }
  }

  private async getDueScheduledContent() {
    const response = await this.catalogClientService.listAllContent(
      1,
      100,
      'programado',
    );
    const now = Date.now();

    return (response.data || []).filter((content) => {
      if (!content.fecha_estreno_disponible) {
        return false;
      }

      return new Date(content.fecha_estreno_disponible).getTime() <= now;
    });
  }

  private async notifyPublishedContent(contents: any[]) {
    if (!contents.length) {
      return;
    }

    const usersRes = await this.authClientService.listUsers();
    if (!usersRes.users?.length) {
      return;
    }

    const recipients = usersRes.users.map((u) => ({
      userId: u.userId,
      email: u.email,
      name: u.name,
    }));

    for (const content of contents) {
      await this.notificationClientService.sendNewContentAlert(
        recipients,
        content.titulo,
        content.tipo_contenido,
        content.anio_estreno,
        content.sinopsis,
      );
    }
  }
}
