export class CreateRatingRequest {
    tipo: 'UP' | 'DOWN' = 'UP';

    constructor(data?: Partial<CreateRatingRequest>) {
        if (data && data.tipo) {
            this.tipo = data.tipo;
        }
    }
}