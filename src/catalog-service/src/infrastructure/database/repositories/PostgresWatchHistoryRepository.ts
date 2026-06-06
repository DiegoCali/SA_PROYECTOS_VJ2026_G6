import { IWatchHistoryRepository } from '../../../domain/repositories/IWatchHistoryRepository';
import { WatchHistory } from '../../../domain/entities/WatchHistory.entity';
import db from '../postgres/PostgresConnection';

export class PostgresWatchHistoryRepository implements IWatchHistoryRepository {
    async save(history: WatchHistory): Promise<void> {
        const query = `
            INSERT INTO watch_history (user_id, profile_id, content_id, last_position_seconds, last_updated, season_number, episode_number)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            ON CONFLICT (profile_id, content_id) 
            DO UPDATE SET last_position_seconds = $4, last_updated = $5, season_number = $6, episode_number = $7
        `;
        await db.query(query, [
            history.userId, 
            history.profileId, 
            history.contentId, 
            history.lastPositionSeconds, 
            history.lastUpdated,
            history.seasonNumber || null,
            history.episodeNumber || null
        ]);
    }

    async findByProfile(profileId: string, limit: number = 20): Promise<WatchHistory[]> {
        const query = `
            SELECT user_id, profile_id, content_id, last_position_seconds, last_updated, season_number, episode_number
            FROM watch_history
            WHERE profile_id = $1
            ORDER BY last_updated DESC
            LIMIT $2
        `;
        const result = await db.query(query, [profileId, limit]);
        return result.rows.map(row => new WatchHistory(
            row.user_id,
            row.profile_id,
            row.content_id,
            row.last_position_seconds,
            row.last_updated,
            row.season_number,
            row.episode_number
        ));
    }

    async findByUserAndContent(userId: string, contentId: string, profileId: string): Promise<WatchHistory | null> {
        const query = `
            SELECT user_id, profile_id, content_id, last_position_seconds, last_updated, season_number, episode_number
            FROM watch_history
            WHERE user_id = $1 AND content_id = $2 AND profile_id = $3
        `;
        const result = await db.query(query, [userId, contentId, profileId]);
        if (result.rows.length === 0) return null;
        const row = result.rows[0];
        return new WatchHistory(
            row.user_id,
            row.profile_id,
            row.content_id,
            row.last_position_seconds,
            row.last_updated,
            row.season_number,
            row.episode_number
        );
    }
}