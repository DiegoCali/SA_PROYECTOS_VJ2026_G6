export class WatchHistory {
    constructor(
        public readonly userId: string,
        public readonly profileId: string,
        public readonly contentId: string,
        public readonly lastPositionSeconds: number,
        public readonly lastUpdated: Date = new Date(),
        public readonly seasonNumber?: number,
        public readonly episodeNumber?: number
    ) {}

    public getProgresoPorcentaje(duracionTotalMinutos: number): number {
        const duracionTotalSegundos = duracionTotalMinutos * 60;
        if (duracionTotalSegundos === 0) return 0;
        return Math.round((this.lastPositionSeconds / duracionTotalSegundos) * 100);
    }
}