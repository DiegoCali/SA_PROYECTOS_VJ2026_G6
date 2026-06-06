import { Router } from 'express';
import { ContentController } from '../controllers/ContentController';

export function setupContentRoutes(controller: ContentController): Router {
    const router = Router();
    
    router.get('/search', controller.search);
    router.get('/:id', controller.getDetails);
    router.post('/:contentId/rate', controller.rateContent);
    
    return router;
}