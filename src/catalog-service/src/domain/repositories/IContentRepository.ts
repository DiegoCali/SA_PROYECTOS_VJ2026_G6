import { Content, Genre } from '../entities/Content.entity';

export interface SearchFilters {
    query?: string;
    generos?: string[];
    anio?: number;
    tipo?: string;
    limit?: number;
    offset?: number;
}

export interface IContentRepository {
    findById(id: string): Promise<Content | null>;
    search(filters: SearchFilters): Promise<{ items: Content[]; total: number }>;
    findHomeContents(limit: number): Promise<{ latest: Content[]; trending: Content[] }>;
    findGenresByIds(ids: string[]): Promise<Genre[]>;
}