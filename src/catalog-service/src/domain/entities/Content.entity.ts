export enum ContentType {
    MOVIE = 'PELICULA',
    SERIES = 'SERIE'
}

export enum ContentStatus {
    ACTIVE = 'ACTIVO',
    INACTIVE = 'INACTIVO'
}

export class Genre {
    constructor(
        public readonly id: string,
        public readonly nombre: string
    ) {}
}

export class Content {
    constructor(
        public readonly id: string,
        public readonly titulo: string,
        public readonly sinopsis: string,
        public readonly tipo: ContentType,
        public readonly anioEstreno: number,
        public readonly duracionMinutos: number,
        public readonly clasificacionEdad: string,
        public readonly urlPoster: string,
        public readonly estado: ContentStatus,
        public readonly generos: Genre[] = [],
        public readonly reparto: Person[] = [],
        public readonly temporadas: Season[] = []
    ) {}

    public isSerie(): boolean {
        return this.tipo === ContentType.SERIES;
    }

    public isMovie(): boolean {
        return this.tipo === ContentType.MOVIE;
    }
}

export class Person {
    constructor(
        public readonly id: string,
        public readonly nombreCompleto: string,
        public readonly biografia: string,
        public readonly rolEnContenido?: string,
        public readonly personaje?: string
    ) {}
}

export class Season {
    constructor(
        public readonly id: string,
        public readonly numeroTemporada: number,
        public readonly titulo: string,
        public readonly anioEstreno: number,
        public readonly episodios: Episode[]
    ) {}
}

export class Episode {
    constructor(
        public readonly id: string,
        public readonly numeroEpisodio: number,
        public readonly titulo: string,
        public readonly sinopsis: string,
        public readonly duracionMinutos: number
    ) {}
}