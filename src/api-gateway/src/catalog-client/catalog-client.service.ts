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
    generos: string[];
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
        const response = firstValueFrom(this.catalogGrpc.searchContent({ q, tipo, genero, anio_desde, anio_hasta }));
        response.then(r => this.logger.log(`searchContent response: ${JSON.stringify(r.data?.[0])}`));
        return response;
    }

    async getContentDetail(id: string): Promise<GetContentDetailResponse> {
        return firstValueFrom(this.catalogGrpc.getContentDetail({ id }));
    }
}
