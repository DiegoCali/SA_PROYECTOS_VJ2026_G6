import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '../dtos/responses/ApiResponse.dto';

export const userIdMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    const userId = req.headers['x-user-id'];
    
    // En desarrollo, permitir peticiones sin userId (usar default)
    if (process.env.ENV === 'local' && !userId) {
        req.headers['x-user-id'] = 'default-user-123';
    }
    
    next();
};