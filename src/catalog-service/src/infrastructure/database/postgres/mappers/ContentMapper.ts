import { Content, ContentType, ContentStatus, Genre, Person, Season, Episode } from '../../../../domain/entities/Content.entity';

export class ContentMapper {
    static toDomain(dbData: any): Content {
        const generos = dbData.generos ? dbData.generos.split(',').map((g: string) => new Genre(g, g)) : [];
        const reparto = dbData.reparto ? dbData.reparto.split(',').map((r: string) => new Person(r, r, '')) : [];
        
        return new Content(
            dbData.uudi || dbData.id,
            dbData.titulo,
            dbData.sinopsis,
            dbData.tipo_contenido === 'SERIE' ? ContentType.SERIES : ContentType.MOVIE,
            dbData.anio_estreno,
            dbData.duracion_minutos,
            dbData.clasificacion_edad,
            dbData.uri_poster,
            dbData.estado === 'ACTIVO' ? ContentStatus.ACTIVE : ContentStatus.INACTIVE,
            generos,
            reparto,
            [] // Seasons se mapean aparte
        );
    }

    static toDomainWithSeasons(contentData: any, seasonsData: any[]): Content {
        const content = this.toDomain(contentData);
        const seasons = seasonsData.map((season: any) => {
            const episodes = season.episodios ? JSON.parse(season.episodios).map((ep: any) => 
                new Episode(ep.id, ep.numero_episodio, ep.titulo, ep.sinopsis, ep.duracion_minutos)
            ) : [];
            return new Season(
                season.uudi,
                season.numero_temporada,
                season.titulo,
                season.anio_estreno,
                episodes
            );
        });
        
        return new Content(
            content.id,
            content.titulo,
            content.sinopsis,
            content.tipo,
            content.anioEstreno,
            content.duracionMinutos,
            content.clasificacionEdad,
            content.urlPoster,
            content.estado,
            content.generos,
            content.reparto,
            seasons
        );
    }

    static toPersistence(content: Content): any {
        return {
            id: content.id,
            titulo: content.titulo,
            sinopsis: content.sinopsis,
            tipo_contenido: content.tipo === ContentType.SERIES ? 'SERIE' : 'PELICULA',
            anio_estreno: content.anioEstreno,
            duracion_minutos: content.duracionMinutos,
            clasificacion_edad: content.clasificacionEdad,
            uri_poster: content.urlPoster,
            estado: content.estado === ContentStatus.ACTIVE ? 'ACTIVO' : 'INACTIVO'
        };
    }
}