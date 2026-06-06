import { Rating, RatingType, ContentRatingAggregate } from '../entities/Rating.entity';

export interface IRatingRepository {
    save(rating: Rating): Promise<void>;
    findByUserAndContent(userId: string, contentId: string): Promise<Rating | null>;
    getContentRatingAggregate(contentId: string, userId?: string): Promise<ContentRatingAggregate>;
    delete(userId: string, contentId: string): Promise<void>;
}