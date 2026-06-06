import { IContentRepository, SearchFilters } from '../../../domain/repositories/IContentRepository';
import { Content, ContentType, Genre, Person } from '../../../domain/entities/Content.entity';
import { ContentMapper } from '../postgres/mappers/ContentMapper';
import db from '../postgres/PostgresConnection';

export class PostgresContentRepository implements IContentRepository {
    async findById(id: string): Promise<Content | null> {
        const contentQuery = `
            SELECT c.*, 
                   STRING_AGG(DISTINCT g.uudi || ':' || g.nombre, ',') as generos,
                   STRING_AGG(DISTINCT p.uudi || ':' || p.nombre_completo, ',') as reparto
            FROM contenido c
            LEFT JOIN contenido_generos cg ON c.uudi = cg.contenido_id
            LEFT JOIN generos g ON cg.genero_id = g.uudi
            LEFT JOIN reparto_contenido rc ON c.uudi = rc.contenido_id
            LEFT JOIN personas p ON rc.reparto_id = p.uudi
            WHERE c.uudi = $1
            GROUP BY c.uudi
        `;
        
        const contentResult = await db.query(contentQuery, [id]);
        if (contentResult.rows.length === 0) return null;
        
        const seasonsQuery = `
            SELECT t.*, 
                   COALESCE(
                       json_agg(
                           json_build_object(
                               'id', e.uudi,
                               'numero_episodio', e.numero_episodio,
                               'titulo', e.titulo,
                               'sinopsis', e.sinopsis,
                               'duracion_minutos', e.duracion_minutos
                           ) ORDER BY e.numero_episodio
                       ) FILTER (WHERE e.uudi IS NOT NULL), '[]'
                   ) as episodios
            FROM temporadas t
            LEFT JOIN episodio e ON t.uudi = e.temporada_id
            WHERE t.contenido_id = $1
            GROUP BY t.uudi
            ORDER BY t.numero_temporada
        `;
        
        const seasonsResult = await db.query(seasonsQuery, [id]);
        
        return ContentMapper.toDomainWithSeasons(contentResult.rows[0], seasonsResult.rows);
    }

    async search(filters: SearchFilters): Promise<{ items: Content[]; total: number }> {
        let sql = `
            SELECT DISTINCT c.*,
                   STRING_AGG(DISTINCT g.nombre, ',') as generos
            FROM contenido c
            LEFT JOIN contenido_generos cg ON c.uudi = cg.contenido_id
            LEFT JOIN generos g ON cg.genero_id = g.uudi
            WHERE c.estado = 'ACTIVO'
        `;
        
        const params: any[] = [];
        let paramIndex = 1;
        
        if (filters.query) {
            sql += ` AND (c.titulo ILIKE $${paramIndex} OR c.sinopsis ILIKE $${paramIndex})`;
            params.push(`%${filters.query}%`);
            paramIndex++;
        }
        
        if (filters.generos && filters.generos.length > 0) {
            sql += ` AND g.uudi = ANY($${paramIndex})`;
            params.push(filters.generos);
            paramIndex++;
        }
        
        if (filters.anio) {
            sql += ` AND c.anio_estreno = $${paramIndex}`;
            params.push(filters.anio);
            paramIndex++;
        }
        
        if (filters.tipo) {
            sql += ` AND c.tipo_contenido = $${paramIndex}`;
            params.push(filters.tipo === 'PELICULA' ? 'PELICULA' : 'SERIE');
            paramIndex++;
        }
        
        // Count total
        const countSql = sql.replace(/SELECT DISTINCT c\.\*, STRING_AGG\(DISTINCT g\.nombre, ','\) as generos/, 'SELECT COUNT(DISTINCT c.uudi) as total');
        const countResult = await db.query(countSql, params);
        const total = parseInt(countResult.rows[0].total);
        
        // Add pagination
        sql += ` GROUP BY c.uudi ORDER BY c.titulo LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(filters.limit || 20, filters.offset || 0);
        
        const result = await db.query(sql, params);
        
        const items = result.rows.map((row: any) => ContentMapper.toDomain(row));
        
        return { items, total };
    }

    async findHomeContents(limit: number): Promise<{ latest: Content[]; trending: Content[] }> {
        const latestQuery = `
            SELECT c.*, STRING_AGG(DISTINCT g.nombre, ',') as generos
            FROM contenido c
            LEFT JOIN contenido_generos cg ON c.uudi = cg.contenido_id
            LEFT JOIN generos g ON cg.genero_id = g.uudi
            WHERE c.estado = 'ACTIVO'
            GROUP BY c.uudi
            ORDER BY c.anio_estreno DESC
            LIMIT $1
        `;
        
        const trendingQuery = `
            SELECT c.*, STRING_AGG(DISTINCT g.nombre, ',') as generos,
                   COALESCE(COUNT(r.user_id), 0) as total_ratings
            FROM contenido c
            LEFT JOIN contenido_generos cg ON c.uudi = cg.contenido_id
            LEFT JOIN generos g ON cg.genero_id = g.uudi
            LEFT JOIN ratings r ON c.uudi = r.content_id
            WHERE c.estado = 'ACTIVO'
            GROUP BY c.uudi
            ORDER BY total_ratings DESC, c.titulo
            LIMIT $1
        `;
        
        const latestResult = await db.query(latestQuery, [limit]);
        const trendingResult = await db.query(trendingQuery, [limit]);
        
        return {
            latest: latestResult.rows.map((row: any) => ContentMapper.toDomain(row)),
            trending: trendingResult.rows.map((row: any) => ContentMapper.toDomain(row))
        };
    }

    async findGenresByIds(ids: string[]): Promise<Genre[]> {
        if (ids.length === 0) return [];
        
        const query = `SELECT uudi as id, nombre FROM generos WHERE uudi = ANY($1)`;
        const result = await db.query(query, [ids]);
        
        return result.rows.map((row: any) => new Genre(row.id, row.nombre));
    }
}