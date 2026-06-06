import { IWatchHistoryRepository } from '../../../domain/repositories/IWatchHistoryRepository';
import { IContentRepository } from '../../../domain/repositories/IContentRepository';
import { AppError } from '../../../shared/errors/AppError';

interface GetUserWatchHistoryRequest {
    userId: string;
    profileId: string;
    limit: number;
}

export class GetUserWatchHistoryUseCase {
    constructor(
        private watchHistoryRepository: IWatchHistoryRepository,
        private contentRepository: IContentRepository
    ) {}

    async execute(request: GetUserWatchHistoryRequest) {
        const { userId, profileId, limit } = request;

        const history = await this.watchHistoryRepository.findByProfile(profileId, limit);
        
        const enrichedHistory = await Promise.all(
            history.map(async (item) => {
                const content = await this.contentRepository.findById(item.contentId);
                if (!content) return null;
                
                return {
                    contentId: item.contentId,
                    contentTitle: content.titulo,
                    contentType: content.tipo,
                    posterUrl: content.urlPoster,
                    lastPositionSeconds: item.lastPositionSeconds,
                    lastUpdated: item.lastUpdated,
                    seasonNumber: item.seasonNumber,
                    episodeNumber: item.episodeNumber,
                    progressPercentage: (item.lastPositionSeconds / (content.duracionMinutos * 60)) * 100
                };
            })
        );
        
        return {
            items: enrichedHistory.filter(item => item !== null),
            total: enrichedHistory.filter(item => item !== null).length
        };
    }
}