export class UpdateProgressRequest {
    contentId: string = '';
    positionSeconds: number = 0;
    seasonNumber?: number;
    episodeNumber?: number;

    constructor(data?: Partial<UpdateProgressRequest>) {
        if (data) {
            this.contentId = data.contentId || '';
            this.positionSeconds = data.positionSeconds || 0;
            this.seasonNumber = data.seasonNumber;
            this.episodeNumber = data.episodeNumber;
        }
    }
}