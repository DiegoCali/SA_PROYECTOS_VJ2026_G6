import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { CatalogClientService } from '../catalog-client/services/catalog-client.service';
import { AuthClientService } from '../auth-client/services/auth-client.service';
import { NotificationClientService } from '../notification-client/services/notification-client.service';
import { SubscriptionClientService } from '../subscription-client/services/subscription-client.service';
import { AdminAuthService } from './admin-auth.service';
import type { Request } from 'express';

@Controller('admin')
export class AdminController {
  constructor(
    private readonly catalogClientService: CatalogClientService,
    private readonly authClientService: AuthClientService,
    private readonly notificationClientService: NotificationClientService,
    private readonly subscriptionClientService: SubscriptionClientService,
    private readonly adminAuthService: AdminAuthService,
  ) {}

  @Post('content')
  async createContent(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Body()
    body: {
      titulo: string;
      sinopsis: string;
      tipo_contenido: string;
      anio_estreno: number;
      duracion_minutos: number;
      clasificacion_edad: string;
      url_poster: string;
      url_backdrop?: string;
      url_video?: string;
      generos: string[];
      fecha_estreno_disponible?: string;
    },
  ) {
    const admin = await this.requireAdmin(request, authorization);
    const result = await this.catalogClientService.createContent({
      ...body,
      admin_user_id: admin.sub,
    });

    return result;
  }

  private async notifyNewContent(
    titulo: string,
    tipoContenido: string,
    anioEstreno: number,
    sinopsis: string,
  ) {
    const usersRes = await this.authClientService.listUsers();
    if (!usersRes.users?.length) return;

    const recipients = usersRes.users.map((u) => ({
      userId: u.userId,
      email: u.email,
      name: u.name,
    }));
    await this.notificationClientService.sendNewContentAlert(
      recipients,
      titulo,
      tipoContenido,
      anioEstreno,
      sinopsis,
    );
  }

  @Put('content/:id')
  async updateContent(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('id') id: string,
    @Body()
    body: {
      titulo?: string;
      sinopsis?: string;
      tipo_contenido?: string;
      anio_estreno?: number;
      duracion_minutos?: number;
      clasificacion_edad?: string;
      url_poster?: string;
      url_backdrop?: string;
      url_video?: string;
      generos?: string[];
      fecha_estreno_disponible?: string;
      estado_publicacion?: string;
    },
  ) {
    const admin = await this.requireAdmin(request, authorization);
    return this.catalogClientService.updateContent(id, {
      ...body,
      admin_user_id: admin.sub,
    });
  }

  @Post('content/:id/episodes')
  async saveEpisodes(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('id') id: string,
    @Body()
    body: {
      temporadas: Array<{
        numero_temporada: number;
        titulo?: string;
        anio_estreno?: number;
        episodios: Array<{
          numero_episodio: number;
          titulo?: string;
          sinopsis?: string;
          url_video?: string;
        }>;
      }>;
    },
  ) {
    const admin = await this.requireAdmin(request, authorization);
    return this.catalogClientService.saveSeriesContent(
      id,
      admin.sub,
      body.temporadas || [],
    );
  }

  @Delete('content/:id')
  async deleteContent(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('id') id: string,
  ) {
    const admin = await this.requireAdmin(request, authorization);
    return this.catalogClientService.deleteContent(id, admin.sub);
  }

  @Post('content/:id/schedule')
  async scheduleContent(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('id') id: string,
    @Body() body: { fecha_estreno_disponible: string },
  ) {
    const admin = await this.requireAdmin(request, authorization);
    const result = await this.catalogClientService.scheduleContent(
      id,
      body.fecha_estreno_disponible,
      admin.sub,
    );

    if (result.success && result.data) {
      this.notifyNewContent(
        result.data.titulo,
        result.data.tipo_contenido,
        result.data.anio_estreno,
        result.data.sinopsis,
      ).catch(() => {});
    }

    return result;
  }

  @Post('content/publish-scheduled')
  async publishScheduled(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Body() body?: { id?: string },
  ) {
    const admin = await this.requireAdmin(request, authorization);
    const scheduledContent = await this.getDueScheduledContent(body?.id);
    const result = await this.catalogClientService.publishScheduledContent(
      body?.id,
      admin.sub,
    );

    if (result.success && (result.affected_count || 0) > 0) {
      scheduledContent.forEach((content) => {
        this.notifyNewContent(
          content.titulo,
          content.tipo_contenido,
          content.anio_estreno,
          content.sinopsis,
        ).catch(() => {});
      });
    }

    return result;
  }

  @Get('content')
  async listAllContent(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('estado_publicacion') estadoPublicacion?: string,
  ) {
    await this.requireAdmin(request, authorization);
    return this.catalogClientService.listAllContent(
      page || 1,
      limit || 20,
      estadoPublicacion,
    );
  }

  @Get('audit')
  async getAuditLog(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Query('contenido_id') contenidoId?: string,
    @Query('accion') accion?: string,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    await this.requireAdmin(request, authorization);
    const response = await this.catalogClientService.getAuditLog({
      contenido_id: contenidoId,
      accion,
      desde,
      hasta,
      page: page || 1,
      limit: limit || 20,
    });

    if (response.data?.length > 0) {
      const uniqueIds = [
        ...new Set(
          response.data.map((e) => e.usuario_admin_id).filter(Boolean),
        ),
      ];
      const userMap = new Map<string, string>();

      await Promise.all(
        uniqueIds.map(async (id) => {
          try {
            const user = await this.authClientService.getUser(id);
            if (user?.name) userMap.set(id, user.name);
          } catch {}
        }),
      );

      response.data = response.data.map((e) => ({
        ...e,
        usuario_admin_nombre:
          userMap.get(e.usuario_admin_id) ||
          e.usuario_admin_id.slice(0, 8) + '...',
      }));
    }

    return response;
  }

  @Get('audit/auth')
  async getAuthAuditLog(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Query('accion') accion?: string,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    await this.requireAdmin(request, authorization);
    const response = await this.authClientService.getAuthAuditLog({
      accion,
      desde,
      hasta,
      page: page || 1,
      limit: limit || 20,
    });

    return {
      success: response.success,
      total: response.total,
      data: (response.data || []).map((e) => ({
        id: e.id,
        timestamp: e.timestamp,
        accion: e.accion,
        usuario_id: e.usuarioId,
        usuario_nombre: e.usuarioNombre,
        detalle: e.detalle,
      })),
    };
  }

  @Get('audit/subscription')
  async getSubscriptionAuditLog(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Query('accion') accion?: string,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    await this.requireAdmin(request, authorization);
    const response = await this.subscriptionClientService.getAuditLog({
      accion,
      desde,
      hasta,
      page: page || 1,
      limit: limit || 20,
    });

    const uniqueIds = [
      ...new Set((response.data || []).map((e) => e.usuarioId).filter(Boolean)),
    ];
    const userMap = new Map<string, string>();

    await Promise.all(
      uniqueIds.map(async (id) => {
        try {
          const user = await this.authClientService.getUser(id);
          if (user?.name) userMap.set(id, user.name);
        } catch {}
      }),
    );

    return {
      success: response.success,
      total: response.total,
      data: (response.data || []).map((e) => ({
        id: e.id,
        timestamp: e.timestamp,
        accion: e.accion,
        suscripcion_id: e.suscripcionId,
        usuario_id: e.usuarioId,
        usuario_nombre: userMap.get(e.usuarioId) || e.usuarioId || 'Sistema',
        estado_anterior: e.estadoAnterior,
        estado_nuevo: e.estadoNuevo,
        detalle: e.detalle,
      })),
    };
  }

  private async requireAdmin(request: Request, authorization = '') {
    return this.adminAuthService.requireAdmin(request, authorization);
  }

  private async getDueScheduledContent(contentId?: string) {
    const response = await this.catalogClientService.listAllContent(
      1,
      100,
      'programado',
    );

    const now = Date.now();
    return (response.data || []).filter((content) => {
      if (contentId && content.id !== contentId) {
        return false;
      }

      if (!content.fecha_estreno_disponible) {
        return false;
      }

      return new Date(content.fecha_estreno_disponible).getTime() <= now;
    });
  }
}
