export class Person {
    constructor(
        public readonly id: string,
        public readonly nombreCompleto: string,
        public readonly biografia: string,
        public readonly rolEnContenido?: string,
        public readonly personaje?: string
    ) {}

    static create(
        id: string,
        nombreCompleto: string,
        biografia: string,
        rolEnContenido?: string,
        personaje?: string
    ): Person {
        return new Person(id, nombreCompleto, biografia, rolEnContenido, personaje);
    }
}