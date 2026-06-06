import { Request, Response } from 'express';
import { GetUserWatchHistoryUseCase } from '../../application/use-cases/watch-history/GetUserWatchHistory.useCase';
import { UpdateWatchProgressUseCase } from '../../application/use-cases/watch-history/UpdateWatchProgress.useCase';
import { ApiResponse } from '../dtos/responses/ApiResponse.dto';

export class WatchHistoryController {
    constructor(
        private getUserWatchHistoryUseCase: GetUserWatchHistoryUseCase,
        private updateWatchProgressUseCase: UpdateWatchProgressUseCase
    ) {}

    getUserHistory = async (req: Request, res: Response): Promise<void> => {
        try {
            const userId = req.headers['x-user-id'] as string;
            const profileId = req.headers['x-profile-id'] as string || userId;
            const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
            
            if (!userId) {
                res.status(401).json(ApiResponse.error('User not authenticated', 401));
                return;
            }
            
            const result = await this.getUserWatchHistoryUseCase.execute({ 
                userId, 
                profileId, 
                limit 
            });
            
            res.status(200).json(ApiResponse.success(result));
        } catch (error: any) {
            const statusCode = error.statusCode || 500;
            res.status(statusCode).json(ApiResponse.error(error.message, statusCode));
        }
    };

    updateProgress = async (req: Request, res: Response): Promise<void> => {
        try {
            const userId = req.headers['x-user-id'] as string;
            const profileId = req.headers['x-profile-id'] as string || userId;
            const { contentId, positionSeconds, seasonNumber, episodeNumber } = req.body;
            
            if (!userId) {
                res.status(401).json(ApiResponse.error('User not authenticated', 401));
                return;
            }
            
            if (!contentId || positionSeconds === undefined) {
                res.status(400).json(ApiResponse.error('Content ID and position are required', 400));
                return;
            }
            
            await this.updateWatchProgressUseCase.execute({
                userId,
                profileId,
                contentId,
                positionSeconds,
                seasonNumber,
                episodeNumber
            });
            
            res.status(200).json(ApiResponse.success({ message: 'Progress updated successfully' }));
        } catch (error: any) {
            const statusCode = error.statusCode || 500;
            res.status(statusCode).json(ApiResponse.error(error.message, statusCode));
        }
    };
}