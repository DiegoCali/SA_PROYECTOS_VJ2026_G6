import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import * as NestMicroservices from '@nestjs/microservices';
import { Observable, firstValueFrom } from 'rxjs';

type ClientGrpc = NestMicroservices.ClientGrpc;

export interface RecommendationItem {
  contentId: string;
  score: number;
  reason: string;
  matchingGenres: string[];
}

export interface GetRecommendationsResponse {
  success: boolean;
  recommendations: RecommendationItem[];
  errorMessage: string;
}

interface RecommendationServiceGrpc {
  getRecommendations(request: {
    profileId: string;
    limit: number;
  }): Observable<GetRecommendationsResponse>;
}

@Injectable()
export class RecommendationClientService implements OnModuleInit {
  private recommendationGrpc: RecommendationServiceGrpc;

  constructor(@Inject('RECOMMENDATION_SERVICE') private readonly client: ClientGrpc) {}

  onModuleInit() {
    this.recommendationGrpc = this.client.getService<RecommendationServiceGrpc>('RecommendationService');
  }

  getRecommendations(profileId: string, limit: number = 10): Promise<GetRecommendationsResponse> {
    return firstValueFrom(this.recommendationGrpc.getRecommendations({ profileId, limit }));
  }
}
