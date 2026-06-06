import { IContentRepository } from '../../../domain/repositories/IContentRepository';
import { IRatingRepository } from '../../../domain/repositories/IRatingRepository';
import { AppError } from '../../../shared/errors/AppError';

interface GetContentDetailsRequest {
    contentId: string;
    userId?: string;
}

export class GetContentDetailsUseCase {
    constructor(
        private contentRepository: IContentRepository,
        private ratingRepository: IRatingRepository
    ) {}

    async execute(request: GetContentDetailsRequest) {
        const { contentId, userId } = request;

        const content = await this.contentRepository.findById(contentId);
        if (!content) {
            throw new AppError('Content not found', 404);
        }

        const ratingAggregate = await this.ratingRepository.getContentRatingAggregate(contentId, userId);

        return {
            ...content,
            calificacion: {
                porcentajeRecomendacion: ratingAggregate.getPorcentajeRecomendacion(),
                totalVotos: ratingAggregate.totalVotes,
                totalLikes: ratingAggregate.totalLikes,
                totalDislikes: ratingAggregate.totalDislikes,
                usuarioCalifico: ratingAggregate.userRating ? ratingAggregate.userRating : null
            }
        };
    }
}