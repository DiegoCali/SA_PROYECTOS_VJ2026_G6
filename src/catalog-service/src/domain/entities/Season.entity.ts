import { Episode } from './Content.entity';

export class Season {
    constructor(
        public readonly id: string,
        public readonly numeroTemporada: number,
        public readonly titulo: string,
        public readonly anioEstreno: number,
        public readonly episodios: Episode[]
    ) {}

    static create(
        id: string,
        numeroTemporada: number,
        titulo: string,
        anioEstreno: number,
        episodios: Episode[]
    ): Season {
        return new Season(id, numeroTemporada, titulo, anioEstreno, episodios);
    }

    public getTotalEpisodios(): number {
        return this.episodios.length;
    }

    public getDuracionTotalMinutos(): number {
        return this.episodios.reduce((total, episode) => total + episode.duracionMinutos, 0);
    }
}