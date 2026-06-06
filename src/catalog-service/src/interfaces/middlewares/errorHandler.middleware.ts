import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../shared/errors/AppError';
import { ApiResponse } from '../dtos/responses/ApiResponse.dto';

export const errorHandler = (
    error: Error | AppError,
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    if (error instanceof AppError) {
        res.status(error.statusCode).json(
            ApiResponse.error(error.message, error.statusCode)
        );
        return;
    }

    console.error('Unhandled error:', error);
    res.status(500).json(
        ApiResponse.error('Internal server error', 500)
    );
};