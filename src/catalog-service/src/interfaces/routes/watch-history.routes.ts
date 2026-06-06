import { Router } from 'express';
import { WatchHistoryController } from '../controllers/WatchHistoryController';

export function setupWatchHistoryRoutes(controller: WatchHistoryController): Router {
    const router = Router();
    
    router.get('/', controller.getUserHistory);
    router.post('/progress', controller.updateProgress);
    
    return router;
}