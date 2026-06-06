import { IRatingRepository } from '../../../domain/repositories/IRatingRepository';
import { Rating, RatingType, ContentRatingAggregate } from '../../../domain/entities/Rating.entity';
import db from '../postgres/PostgresConnection';

export class PostgresRatingRepository implements IRatingRepository {
    async save(rating: Rating): Promise<void> {
        const query = `
            INSERT INTO ratings (user_id, content_id, tipo, fecha_creacion)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (user_id, content_id) 
            DO UPDATE SET tipo = $3, fecha_creacion = $4
        `;
        await db.query(query, [rating.userId, rating.contentId, rating.tipo, rating.fechaCreacion]);
    }

    async findByUserAndContent(userId: string, contentId: string): Promise<Rating | null> {
        const query = `SELECT user_id, content_id, tipo, fecha_creacion FROM ratings WHERE user_id = $1 AND content_id = $2`;
        const result = await db.query(query, [userId, contentId]);
        if (result.rows.length === 0) return null;
        const row = result.rows[0];
        return new Rating(row.user_id, row.content_id, row.tipo, row.fecha_creacion);
    }

    async getContentRatingAggregate(contentId: string, userId?: string): Promise<ContentRatingAggregate> {
        const query = `
            SELECT 
                COUNT(CASE WHEN tipo = 'UP' THEN 1 END) as likes,
                COUNT(CASE WHEN tipo = 'DOWN' THEN 1 END) as dislikes
            FROM ratings
            WHERE content_id = $1
        `;
        const result = await db.query(query, [contentId]);
        const row = result.rows[0];
        
        let userRating: RatingType | undefined = undefined;
        if (userId) {
            const userRatingResult = await this.findByUserAndContent(userId, contentId);
            userRating = userRatingResult?.tipo;
        }
        
        return new ContentRatingAggregate(
            contentId,
            parseInt(row.likes),
            parseInt(row.dislikes),
            parseInt(row.likes) + parseInt(row.dislikes),
            userRating
        );
    }

    async delete(userId: string, contentId: string): Promise<void> {
        const query = `DELETE FROM ratings WHERE user_id = $1 AND content_id = $2`;
        await db.query(query, [userId, contentId]);
    }
}