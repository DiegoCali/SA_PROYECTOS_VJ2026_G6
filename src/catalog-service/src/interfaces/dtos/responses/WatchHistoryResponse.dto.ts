export class WatchHistoryResponse {
    id: string;
    contentId: string;
    contentTitle: string;
    contentType: string;
    posterUrl: string;
    lastPositionSeconds: number;
    progressPercentage: number;
    lastUpdated: Date;
    seasonNumber?: number;
    episodeNumber?: number;
    episodeTitle?: string;

    constructor(data?: Partial<WatchHistoryResponse>) {
        this.id = data?.id || '';
        this.contentId = data?.contentId || '';
        this.contentTitle = data?.contentTitle || '';
        this.contentType = data?.contentType || '';
        this.posterUrl = data?.posterUrl || '';
        this.lastPositionSeconds = data?.lastPositionSeconds || 0;
        this.progressPercentage = data?.progressPercentage || 0;
        this.lastUpdated = data?.lastUpdated || new Date();
        this.seasonNumber = data?.seasonNumber;
        this.episodeNumber = data?.episodeNumber;
        this.episodeTitle = data?.episodeTitle;
    }

    static fromWatchHistory(history: any, content?: any): WatchHistoryResponse {
        return new WatchHistoryResponse({
            id: history.id || history.contentId,
            contentId: history.contentId,
            contentTitle: content?.titulo || history.contentTitle || '',
            contentType: content?.tipo || history.contentType || '',
            posterUrl: content?.urlPoster || history.posterUrl || '',
            lastPositionSeconds: history.lastPositionSeconds,
            progressPercentage: history.progressPercentage || 0,
            lastUpdated: history.lastUpdated,
            seasonNumber: history.seasonNumber,
            episodeNumber: history.episodeNumber,
            episodeTitle: history.episodeTitle
        });
    }
}