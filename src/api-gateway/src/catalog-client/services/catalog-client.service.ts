import { Inject, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import * as NestMicroservices from "@nestjs/microservices";
import { Observable, firstValueFrom } from "rxjs";

type ClientGrpc = NestMicroservices.ClientGrpc;

interface GenreResponse {
    id: string;
    nombre: string;
}

interface GetGenresResponse {
    success: boolean;
    data: GenreResponse[];
}

interface GetFiltersResponse {
    generos: string[];
    anios: number[];
}

interface ContentResponse {
    id: string;
    titulo: string;
    sinopsis: string;
    tipo_contenido: string;
    anio_estreno: number;
    duracion_minutos: number | null;
    clasificacion_edad: string;
    url_poster: string;
    url_backdrop?: string;
    url_video?: string;
    generos: string[];
    fecha_estreno_disponible?: string;
}

interface GetContentResponse {
    success: boolean;
    total: number;
    data: ContentResponse[];
}

interface RepartoResponse {
    id: string;
    biografia: string;
    rol_nombre: string;
    personaje_nombre: string;
}

interface EpisodioResponse {
    id: string;
    numero_episodio: number;
    titulo: string;
    sinopsis: string;
    url_video?: string;
}

interface TemporadaResponse {
    id: string;
    numero_temporada: number;
    titulo: string;
    anio_estreno: number;
    episodios: EpisodioResponse[];
}

interface GetContentDetailResponse extends ContentResponse {
    reparto: RepartoResponse[];
    temporadas: TemporadaResponse[];
}

interface CatalogServiceGrpc {
    getGenres(req: {}): Observable<GetGenresResponse>;
    getFilters(req: {}): Observable<GetFiltersResponse>;
    searchContent(req: {
        q?: string;
        tipo?: string;
        genero?: string;
        anio_desde?: number;
        anio_hasta?: number;
    }): Observable<GetContentResponse>;
    getContentDetail(req: { id: string }): Observable<GetContentDetailResponse>;
    createContent(req: {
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
        admin_user_id: string;
    }): Observable<ContentOperationResponse>;
    updateContent(req: {
        id: string;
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
        admin_user_id: string;
    }): Observable<ContentOperationResponse>;
    deleteContent(req: { id: string; admin_user_id: string }): Observable<ContentOperationResponse>;
    scheduleContent(req: { id: string; fecha_estreno_disponible: string; admin_user_id: string }): Observable<ContentOperationResponse>;
    listAllContent(req: {
        page?: number;
        limit?: number;
        estado_publicacion?: string;
    }): Observable<ListAllContentResponse>;
    getAuditLog(req: {
        contenido_id?: string;
        accion?: string;
        desde?: string;
        hasta?: string;
        page?: number;
        limit?: number;
    }): Observable<GetAuditLogResponse>;
    publishScheduledContent(req: { id?: string; admin_user_id: string }): Observable<ContentOperationResponse>;
    saveSeriesContent(req: {
        serie_id: string;
        admin_user_id?: string;
        temporadas: Array<{
            numero_temporada: number;
            titulo?: string;
            anio_estreno?: number;
            episodios: Array<{ numero_episodio: number; titulo?: string; sinopsis?: string; url_video?: string }>;
        }>;
    }): Observable<ContentOperationResponse>;
}

export interface ContentOperationResponse {
    success: boolean;
    data?: any;
    error_message?: string;
    affected_count?: number;
}

export interface ListAllContentResponse {
    success: boolean;
    total: number;
    data: any[];
    error_message?: string;
}

export interface AuditLogEntry {
    id: string;
    tabla_afectada: string;
    contenido_id: string;
    usuario_admin_id: string;
    usuario_admin_nombre?: string;
    accion: string;
    estado_anterior: string;
    estado_nuevo: string;
    resumen_cambios: string;
    creado_en: string;
}

export interface GetAuditLogResponse {
    success: boolean;
    data: AuditLogEntry[];
    total: number;
    error_message?: string;
}

@Injectable()
export class CatalogClientService implements OnModuleInit {
    private readonly logger = new Logger(CatalogClientService.name);
    private catalogGrpc?: CatalogServiceGrpc;

    constructor(@Inject('CATALOG_SERVICE') private readonly client: ClientGrpc) {}

    onModuleInit() {
        this.catalogGrpc = this.client.getService<CatalogServiceGrpc>('CatalogService');
    }

    async getGenres(): Promise<GetGenresResponse> {
        return firstValueFrom(this.catalogGrpc.getGenres({}));
    }

    async getFilters(): Promise<GetFiltersResponse> {
        return firstValueFrom(this.catalogGrpc.getFilters({}));
    }

    async searchContent(q?: string, tipo?: string, genero?: string, anio_desde?: number, anio_hasta?: number): Promise<GetContentResponse> {
        const response = await firstValueFrom(this.catalogGrpc.searchContent({ q, tipo, genero, anio_desde, anio_hasta }));
        this.logger.log(`searchContent response: ${JSON.stringify(response.data?.[0])}`);
        return response;
    }

    async getContentDetail(id: string): Promise<GetContentDetailResponse> {
        return firstValueFrom(this.catalogGrpc.getContentDetail({ id }));
    }

    async createContent(data: {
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
        admin_user_id: string;
    }): Promise<ContentOperationResponse> {
        return firstValueFrom(this.catalogGrpc.createContent(data));
    }

    async updateContent(id: string, data: {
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
        admin_user_id: string;
    }): Promise<ContentOperationResponse> {
        return firstValueFrom(this.catalogGrpc.updateContent({ id, ...data }));
    }

    async deleteContent(id: string, adminUserId: string): Promise<ContentOperationResponse> {
        return firstValueFrom(this.catalogGrpc.deleteContent({ id, admin_user_id: adminUserId }));
    }

    async scheduleContent(id: string, fechaEstreno: string, adminUserId: string): Promise<ContentOperationResponse> {
        return firstValueFrom(this.catalogGrpc.scheduleContent({ id, fecha_estreno_disponible: fechaEstreno, admin_user_id: adminUserId }));
    }

    async listAllContent(page = 1, limit = 20, estadoPublicacion?: string): Promise<ListAllContentResponse> {
        return firstValueFrom(this.catalogGrpc.listAllContent({ page, limit, estado_publicacion: estadoPublicacion }));
    }

    async getAuditLog(filters: {
        contenido_id?: string;
        accion?: string;
        desde?: string;
        hasta?: string;
        page?: number;
        limit?: number;
    }): Promise<GetAuditLogResponse> {
        return firstValueFrom(this.catalogGrpc.getAuditLog(filters));
    }

    async publishScheduledContent(id: string | undefined, adminUserId: string | undefined): Promise<ContentOperationResponse> {
        return firstValueFrom(this.catalogGrpc.publishScheduledContent({ id, admin_user_id: adminUserId || '' }));
    }

    async saveSeriesContent(serieId: string, adminUserId: string, temporadas: Array<{
        numero_temporada: number;
        titulo?: string;
        anio_estreno?: number;
        episodios: Array<{ numero_episodio: number; titulo?: string; sinopsis?: string; url_video?: string }>;
    }>): Promise<ContentOperationResponse> {
        return firstValueFrom(this.catalogGrpc.saveSeriesContent({ serie_id: serieId, admin_user_id: adminUserId, temporadas }));
    }
}
