import { IContentRepository, SearchFilters } from '../../../domain/repositories/IContentRepository';

export class GetCatalogContentUseCase {
    constructor(private contentRepository: IContentRepository) {}

    async execute(filters: SearchFilters) {
        const { items, total } = await this.contentRepository.search(filters);
        
        return {
            items: items.map(content => ({
                id: content.id,
                titulo: content.titulo,
                tipo: content.tipo,
                anioEstreno: content.anioEstreno,
                urlPoster: content.urlPoster,
                generos: content.generos,
                porcentajeRecomendacion: 0 // Se calculará después con el rating
            })),
            total,
            page: Math.floor((filters.offset || 0) / (filters.limit || 20)) + 1,
            limit: filters.limit || 20
        };
    }
}