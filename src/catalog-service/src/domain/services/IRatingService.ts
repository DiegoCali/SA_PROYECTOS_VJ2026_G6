import { RatingType } from '../entities/Rating.entity';

export interface IRatingService {
    calculatePercentage(likes: number, dislikes: number): number;
    validateRatingType(tipo: string): boolean;
    getRecommendationLabel(percentage: number): 'Muy Recomendado' | 'Recomendado' | 'Regular' | 'Malo';
}

export class RatingService implements IRatingService {
    calculatePercentage(likes: number, dislikes: number): number {
        const total = likes + dislikes;
        if (total === 0) return 0;
        return Math.round((likes / total) * 100);
    }

    validateRatingType(tipo: string): boolean {
        return tipo === 'UP' || tipo === 'DOWN';
    }

    getRecommendationLabel(percentage: number): 'Muy Recomendado' | 'Recomendado' | 'Regular' | 'Malo' {
        if (percentage >= 80) return 'Muy Recomendado';
        if (percentage >= 60) return 'Recomendado';
        if (percentage >= 40) return 'Regular';
        return 'Malo';
    }
}