import { WatchHistory } from '../entities/WatchHistory.entity';

export interface IWatchHistoryRepository {
    save(history: WatchHistory): Promise<void>;
    findByProfile(profileId: string, limit: number): Promise<WatchHistory[]>;
    findByUserAndContent(userId: string, contentId: string, profileId: string): Promise<WatchHistory | null>;
}