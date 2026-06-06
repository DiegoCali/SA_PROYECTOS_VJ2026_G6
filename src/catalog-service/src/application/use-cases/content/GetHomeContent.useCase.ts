import { IContentRepository } from '../../../domain/repositories/IContentRepository';

export class GetHomeContentUseCase {
    constructor(private contentRepository: IContentRepository) {}

    async execute(limit: number = 10) {
        const { latest, trending } = await this.contentRepository.findHomeContents(limit);
        
        return {
            latest: latest.map(content => ({
                id: content.id,
                titulo: content.titulo,
                tipo: content.tipo,
                urlPoster: content.urlPoster,
                anioEstreno: content.anioEstreno
            })),
            trending: trending.map(content => ({
                id: content.id,
                titulo: content.titulo,
                tipo: content.tipo,
                urlPoster: content.urlPoster,
                anioEstreno: content.anioEstreno
            }))
        };
    }
}