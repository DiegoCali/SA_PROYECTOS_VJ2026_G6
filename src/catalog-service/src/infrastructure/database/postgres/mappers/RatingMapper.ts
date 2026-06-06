import { Rating, RatingType } from '../../../../domain/entities/Rating.entity';

export class RatingMapper {
    static toDomain(dbData: any): Rating {
        return new Rating(
            dbData.user_id,
            dbData.content_id,
            dbData.tipo as RatingType,
            dbData.fecha_creacion
        );
    }

    static toPersistence(rating: Rating): any {
        return {
            user_id: rating.userId,
            content_id: rating.contentId,
            tipo: rating.tipo,
            fecha_creacion: rating.fechaCreacion
        };
    }
}