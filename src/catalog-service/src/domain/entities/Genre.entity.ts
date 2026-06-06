export class Genre {
    constructor(
        public readonly id: string,
        public readonly nombre: string
    ) {}

    static create(id: string, nombre: string): Genre {
        return new Genre(id, nombre);
    }
}