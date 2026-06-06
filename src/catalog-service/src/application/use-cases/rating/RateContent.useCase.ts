import { IRatingRepository } from '../../../domain/repositories/IRatingRepository';
import { IContentRepository } from '../../../domain/repositories/IContentRepository';
import { Rating, RatingType } from '../../../domain/entities/Rating.entity';
import { AppError } from '../../../shared/errors/AppError';

interface RateContentRequest {
    userId: string;
    contentId: string;
    tipo: 'UP' | 'DOWN';
}

export class RateContentUseCase {
    constructor(
        private ratingRepository: IRatingRepository,
        private contentRepository: IContentRepository
    ) {}

    async execute(request: RateContentRequest): Promise<void> {
        const { userId, contentId, tipo } = request;

        const content = await this.contentRepository.findById(contentId);
        if (!content) {
            throw new AppError('Content not found', 404);
        }

        const existingRating = await this.ratingRepository.findByUserAndContent(userId, contentId);

        if (existingRating) {
            if (existingRating.tipo === tipo) {
                await this.ratingRepository.delete(userId, contentId);
            } else {
                const newRating = new Rating(userId, contentId, tipo as RatingType);
                await this.ratingRepository.save(newRating);
            }
        } else {
            const newRating = new Rating(userId, contentId, tipo as RatingType);
            await this.ratingRepository.save(newRating);
        }
    }
}