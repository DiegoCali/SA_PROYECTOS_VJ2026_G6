export enum RatingType {
    LIKE = 'UP',
    DISLIKE = 'DOWN'
}

export class Rating {
    constructor(
        public readonly userId: string,
        public readonly contentId: string,
        public readonly tipo: RatingType,
        public readonly fechaCreacion: Date = new Date()
    ) {}
}

export class ContentRatingAggregate {
    constructor(
        public readonly contentId: string,
        public readonly totalLikes: number,
        public readonly totalDislikes: number,
        public readonly totalVotes: number,
        public readonly userRating?: RatingType
    ) {}

    public getPorcentajeRecomendacion(): number {
        if (this.totalVotes === 0) return 0;
        return Math.round((this.totalLikes / this.totalVotes) * 100);
    }
}