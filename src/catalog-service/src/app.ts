import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import env from './infrastructure/config/env';
import { errorHandler } from './interfaces/middlewares/errorHandler.middleware';
import { userIdMiddleware } from './interfaces/middlewares/userId.middleware';

// Repositories - CORREGIDAS LAS RUTAS
import { PostgresContentRepository } from './infrastructure/database/repositories/PostgresContentRepository';
import { PostgresRatingRepository } from './infrastructure/database/repositories/PostgresRatingRepository';
import { PostgresWatchHistoryRepository } from './infrastructure/database/repositories/PostgresWatchHistoryRepository';

// Use Cases
import { SearchContentUseCase } from './application/use-cases/content/SearchContent.useCase';
import { GetContentDetailsUseCase } from './application/use-cases/content/GetContentDetails.useCase';
import { RateContentUseCase } from './application/use-cases/rating/RateContent.useCase';
import { GetUserWatchHistoryUseCase } from './application/use-cases/watch-history/GetUserWatchHistory.useCase';
import { UpdateWatchProgressUseCase } from './application/use-cases/watch-history/UpdateWatchProgress.useCase';

// Controllers 
import { ContentController } from './interfaces/controllers/ContentController';
import { WatchHistoryController } from './interfaces/controllers/WatchHistoryController';
import { setupContentRoutes } from './interfaces/routes/content.routes';
import { setupWatchHistoryRoutes } from './interfaces/routes/watch-history.routes';

class App {
    public app: Application;
    private contentController!: ContentController;
    private watchHistoryController!: WatchHistoryController;

    constructor() {
        this.app = express();
        this.setupRepositoriesAndUseCases();
        this.middlewares();
        this.routes();
        this.errorHandling();
    }

    private setupRepositoriesAndUseCases(): void {
        const contentRepository = new PostgresContentRepository();
        const ratingRepository = new PostgresRatingRepository();
        const watchHistoryRepository = new PostgresWatchHistoryRepository();

        const searchContentUseCase = new SearchContentUseCase(contentRepository);
        const getContentDetailsUseCase = new GetContentDetailsUseCase(contentRepository, ratingRepository);
        const rateContentUseCase = new RateContentUseCase(ratingRepository, contentRepository);
        const getUserWatchHistoryUseCase = new GetUserWatchHistoryUseCase(watchHistoryRepository, contentRepository);
        const updateWatchProgressUseCase = new UpdateWatchProgressUseCase(watchHistoryRepository, contentRepository);

        this.contentController = new ContentController(
            searchContentUseCase,
            getContentDetailsUseCase,
            rateContentUseCase
        );

        this.watchHistoryController = new WatchHistoryController(
            getUserWatchHistoryUseCase,
            updateWatchProgressUseCase
        );
    }

    private middlewares(): void {
        this.app.use(helmet());
        this.app.use(cors());
        this.app.use(express.json());
        this.app.use(userIdMiddleware);
    }

    private routes(): void {
        this.app.use('/api/content', setupContentRoutes(this.contentController));
        this.app.use('/api/watch-history', setupWatchHistoryRoutes(this.watchHistoryController));
        
        this.app.get('/health', (req, res) => {
            res.status(200).json({ status: 'OK', service: 'catalog-service' });
        });
    }

    private errorHandling(): void {
        this.app.use(errorHandler);
    }

    public start(): void {
        this.app.listen(env.PORT, () => {
            console.log(`Catalog Service running on port ${env.PORT}`);
            console.log(`Environment: ${env.ENV}`);
        });
    }
}

export default new App();