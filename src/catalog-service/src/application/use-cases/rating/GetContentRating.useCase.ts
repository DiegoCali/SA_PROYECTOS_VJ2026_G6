import { IRatingRepository } from '../../../domain/repositories/IRatingRepository';
import { RatingService } from '../../../domain/services/IRatingService';

export class GetContentRatingUseCase {
    private ratingService: RatingService;
    
    constructor(private ratingRepository: IRatingRepository) {
        this.ratingService = new RatingService();
    }

    async execute(contentId: string, userId?: string) {
        const aggregate = await this.ratingRepository.getContentRatingAggregate(contentId, userId);
        
        return {
            contentId: aggregate.contentId,
            porcentajeRecomendacion: aggregate.getPorcentajeRecomendacion(),
            totalVotos: aggregate.totalVotes,
            totalLikes: aggregate.totalLikes,
            totalDislikes: aggregate.totalDislikes,
            etiquetaRecomendacion: this.ratingService.getRecommendationLabel(aggregate.getPorcentajeRecomendacion()),
            usuarioCalifico: aggregate.userRating || null
        };
    }
}