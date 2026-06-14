import { Body, Controller, Delete, Get, Headers, HttpException, HttpStatus, Param, Post, Put, Query, Req } from '@nestjs/common';
import { CatalogClientService } from '../catalog-client/services/catalog-client.service';
import { AuthClientService } from '../auth-client/services/auth-client.service';
import type { Request } from 'express';

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'qtv_session';

@Controller('admin')
export class AdminController {
  constructor(
    private readonly catalogClientService: CatalogClientService,
    private readonly authClientService: AuthClientService,
  ) {}

  @Post('content')
  async createContent(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Body() body: {
      titulo: string;
      sinopsis: string;
      tipo_contenido: string;
      anio_estreno: number;
      duracion_minutos: number;
      clasificacion_edad: string;
      url_poster: string;
      generos: string[];
      fecha_estreno_disponible?: string;
    },
  ) {
    const admin = await this.requireAdmin(request, authorization);
    return this.catalogClientService.createContent({
      ...body,
      admin_user_id: admin.sub,
    });
  }

  @Put('content/:id')
  async updateContent(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('id') id: string,
    @Body() body: {
      titulo?: string;
      sinopsis?: string;
      tipo_contenido?: string;
      anio_estreno?: number;
      duracion_minutos?: number;
      clasificacion_edad?: string;
      url_poster?: string;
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
    return this.catalogClientService.scheduleContent(id, body.fecha_estreno_disponible, admin.sub);
  }

  @Post('content/publish-scheduled')
  async publishScheduled(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Body() body?: { id?: string },
  ) {
    const admin = await this.requireAdmin(request, authorization);
    return this.catalogClientService.publishScheduledContent(body?.id, admin.sub);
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
    return this.catalogClientService.listAllContent(page || 1, limit || 20, estadoPublicacion);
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
      const uniqueIds = [...new Set(response.data.map(e => e.usuario_admin_id).filter(Boolean))];
      const userMap = new Map<string, string>();

      await Promise.all(uniqueIds.map(async (id) => {
        try {
          const user = await this.authClientService.getUser(id);
          if (user?.name) userMap.set(id, user.name);
        } catch {}
      }));

      response.data = response.data.map(e => ({
        ...e,
        usuario_admin_nombre: userMap.get(e.usuario_admin_id) || e.usuario_admin_id.slice(0, 8) + '...',
      }));
    }

    return response;
  }

  private async requireAdmin(request: Request, authorization = '') {
    const token = this.extractToken(request, authorization);
    const session = await this.authClientService.validateToken(token);

    if (!session.isValid) {
      throw new HttpException('Token inválido o expirado', HttpStatus.UNAUTHORIZED);
    }

    if (session.rol !== 'ADMIN') {
      throw new HttpException('Acceso denegado: se requiere rol de administrador', HttpStatus.FORBIDDEN);
    }

    return { sub: session.userId, rol: session.rol };
  }

  private extractToken(request: Request, authorization = ''): string {
    const bearerToken = this.tryExtractBearerToken(authorization);
    if (bearerToken) {
      return bearerToken;
    }

    const cookies = this.parseCookies(request.headers.cookie || '');
    const cookieToken = cookies[SESSION_COOKIE_NAME];
    if (!cookieToken) {
      throw new HttpException('Se requiere token de sesión', HttpStatus.UNAUTHORIZED);
    }

    return cookieToken;
  }

  private tryExtractBearerToken(authorization = ''): string | null {
    const [scheme, token] = authorization.split(' ');
    if (scheme === 'Bearer' && token) {
      return token;
    }
    return null;
  }

  private parseCookies(cookieHeader: string): Record<string, string> {
    return cookieHeader
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .reduce<Record<string, string>>((cookies, entry) => {
        const separatorIndex = entry.indexOf('=');
        if (separatorIndex === -1) {
          return cookies;
        }
        const key = entry.slice(0, separatorIndex).trim();
        const value = decodeURIComponent(entry.slice(separatorIndex + 1).trim());
        cookies[key] = value;
        return cookies;
      }, {});
  }
}
