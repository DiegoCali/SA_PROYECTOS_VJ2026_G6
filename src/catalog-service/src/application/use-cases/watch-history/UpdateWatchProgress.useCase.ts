import { IWatchHistoryRepository } from '../../../domain/repositories/IWatchHistoryRepository';
import { IContentRepository } from '../../../domain/repositories/IContentRepository';
import { WatchHistory } from '../../../domain/entities/WatchHistory.entity';
import { AppError } from '../../../shared/errors/AppError';

interface UpdateProgressRequest {
    userId: string;
    profileId: string;
    contentId: string;
    positionSeconds: number;
    seasonNumber?: number;
    episodeNumber?: number;
}

export class UpdateWatchProgressUseCase {
    constructor(
        private watchHistoryRepository: IWatchHistoryRepository,
        private contentRepository: IContentRepository
    ) {}

    async execute(request: UpdateProgressRequest): Promise<void> {
        const { userId, profileId, contentId, positionSeconds, seasonNumber, episodeNumber } = request;

        const content = await this.contentRepository.findById(contentId);
        if (!content) {
            throw new AppError('Content not found', 404);
        }

        const watchHistory = new WatchHistory(
            userId,
            profileId,
            contentId,
            positionSeconds,
            new Date(),
            seasonNumber,
            episodeNumber
        );

        await this.watchHistoryRepository.save(watchHistory);
    }
}