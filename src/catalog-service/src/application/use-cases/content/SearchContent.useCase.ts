import { IContentRepository, SearchFilters } from '../../../domain/repositories/IContentRepository';

export class SearchContentUseCase {
    constructor(private contentRepository: IContentRepository) {}

    async execute(filters: SearchFilters) {
        const { items, total } = await this.contentRepository.search(filters);
        return { items, total };
    }
}