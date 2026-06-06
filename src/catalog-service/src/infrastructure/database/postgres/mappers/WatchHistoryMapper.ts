import { WatchHistory } from '../../../../domain/entities/WatchHistory.entity';

export class WatchHistoryMapper {
    static toDomain(dbData: any): WatchHistory {
        return new WatchHistory(
            dbData.user_id,
            dbData.profile_id,
            dbData.content_id,
            dbData.last_position_seconds,
            dbData.last_updated,
            dbData.season_number,
            dbData.episode_number
        );
    }

    static toPersistence(history: WatchHistory): any {
        return {
            user_id: history.userId,
            profile_id: history.profileId,
            content_id: history.contentId,
            last_position_seconds: history.lastPositionSeconds,
            last_updated: history.lastUpdated,
            season_number: history.seasonNumber || null,
            episode_number: history.episodeNumber || null
        };
    }
}