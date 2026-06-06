import { Request, Response } from 'express';
import { SearchContentUseCase } from '../../application/use-cases/content/SearchContent.useCase';
import { GetContentDetailsUseCase } from '../../application/use-cases/content/GetContentDetails.useCase';
import { RateContentUseCase } from '../../application/use-cases/rating/RateContent.useCase';
import { ApiResponse } from '../dtos/responses/ApiResponse.dto';
import { SearchContentRequest } from '../dtos/requests/SearchContentRequest.dto';

export class ContentController {
    constructor(
        private searchContentUseCase: SearchContentUseCase,
        private getContentDetailsUseCase: GetContentDetailsUseCase,
        private rateContentUseCase: RateContentUseCase
    ) {}

    search = async (req: Request, res: Response): Promise<void> => {
        try {
            const filters: SearchContentRequest = {
                query: req.query.query as string,
                generos: req.query.generos ? (req.query.generos as string).split(',') : undefined,
                anio: req.query.anio ? parseInt(req.query.anio as string) : undefined,
                tipo: req.query.tipo as string,
                limit: req.query.limit ? parseInt(req.query.limit as string) : 20,
                offset: req.query.offset ? parseInt(req.query.offset as string) : 0
            };
            
            const result = await this.searchContentUseCase.execute(filters);
            res.status(200).json(ApiResponse.success(result));
        } catch (error) {
            res.status(500).json(ApiResponse.error('Error searching content', 500));
        }
    };

    getDetails = async (req: Request, res: Response): Promise<void> => {
        try {
            // CORREGIDO: Asegurar que id sea string
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const userId = req.headers['x-user-id'] as string;
            
            const result = await this.getContentDetailsUseCase.execute({ contentId: id, userId });
            res.status(200).json(ApiResponse.success(result));
        } catch (error: any) {
            const statusCode = error.statusCode || 500;
            res.status(statusCode).json(ApiResponse.error(error.message, statusCode));
        }
    };

    rateContent = async (req: Request, res: Response): Promise<void> => {
        try {
            const userId = req.headers['x-user-id'] as string;
            if (!userId) {
                res.status(401).json(ApiResponse.error('User not authenticated', 401));
                return;
            }
            
            // CORREGIDO: Asegurar que contentId sea string
            const contentId = Array.isArray(req.params.contentId) ? req.params.contentId[0] : req.params.contentId;
            const { tipo } = req.body;
            
            if (!tipo || !['UP', 'DOWN'].includes(tipo)) {
                res.status(400).json(ApiResponse.error('Invalid rating type. Must be UP or DOWN', 400));
                return;
            }
            
            await this.rateContentUseCase.execute({ userId, contentId, tipo });
            res.status(200).json(ApiResponse.success({ message: 'Rating saved successfully' }));
        } catch (error: any) {
            const statusCode = error.statusCode || 500;
            res.status(statusCode).json(ApiResponse.error(error.message, statusCode));
        }
    };
}