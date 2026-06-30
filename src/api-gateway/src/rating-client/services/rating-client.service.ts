import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import * as NestMicroservices from '@nestjs/microservices';
import { Observable, firstValueFrom } from 'rxjs';

type ClientGrpc = NestMicroservices.ClientGrpc;

export interface RatingRecord {
  id: string;
  profileId: string;
  contentId: string;
  ratingType: string;
  stars: number;
  recommended: boolean;
  hasStars: boolean;
  hasRecommended: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface RatingResponse {
  success: boolean;
  rating?: RatingRecord;
  errorMessage: string;
}

export interface ContentRatingSummary {
  contentId: string;
  averageStars: number;
  ratingsCount: number;
  recommendationsCount: number;
  thumbsUpCount: number;
  thumbsDownCount: number;
  recommendationPercentage: number;
}

export interface ContentSummaryResponse {
  success: boolean;
  summary?: ContentRatingSummary;
  errorMessage: string;
}

export interface ContentSummariesResponse {
  success: boolean;
  summaries: ContentRatingSummary[];
  errorMessage: string;
}

export interface ListProfileRatingsResponse {
  success: boolean;
  ratings: RatingRecord[];
  errorMessage: string;
}

export interface OperationResponse {
  success: boolean;
  errorMessage: string;
}

interface RatingServiceGrpc {
  upsertRating(request: {
    profileId: string;
    contentId: string;
    stars?: number;
    recommended?: boolean;
  }): Observable<RatingResponse>;

  getProfileRating(request: {
    profileId: string;
    contentId: string;
  }): Observable<RatingResponse>;

  listProfileRatings(request: {
    profileId: string;
  }): Observable<ListProfileRatingsResponse>;

  getContentSummary(request: {
    contentId: string;
  }): Observable<ContentSummaryResponse>;

  getContentSummaries(request: {
    contentIds: string[];
  }): Observable<ContentSummariesResponse>;

  deleteRating(request: {
    profileId: string;
    contentId: string;
  }): Observable<OperationResponse>;
}
@Injectable()
export class RatingClientService implements OnModuleInit {
  private ratingGrpc: RatingServiceGrpc;

  constructor(@Inject('RATING_SERVICE') private readonly client: ClientGrpc) {}

  onModuleInit() {
    this.ratingGrpc =
      this.client.getService<RatingServiceGrpc>('RatingService');
  }

  upsertRating(
    profileId: string,
    contentId: string,
    stars?: number,
    recommended?: boolean,
  ): Promise<RatingResponse> {
    const payload: {
      profileId: string;
      contentId: string;
      stars?: number;
      recommended?: boolean;
    } = {
      profileId,
      contentId,
    };

    if (stars !== undefined) {
      payload.stars = stars;
    }
    if (recommended !== undefined) {
      payload.recommended = recommended;
    }

    return firstValueFrom(this.ratingGrpc.upsertRating(payload));
  }

  getProfileRating(
    profileId: string,
    contentId: string,
  ): Promise<RatingResponse> {
    return firstValueFrom(
      this.ratingGrpc.getProfileRating({ profileId, contentId }),
    );
  }

  listProfileRatings(profileId: string): Promise<ListProfileRatingsResponse> {
    return firstValueFrom(this.ratingGrpc.listProfileRatings({ profileId }));
  }

  getContentSummary(contentId: string): Promise<ContentSummaryResponse> {
    return firstValueFrom(this.ratingGrpc.getContentSummary({ contentId }));
  }

  getContentSummaries(contentIds: string[]): Promise<ContentSummariesResponse> {
    return firstValueFrom(this.ratingGrpc.getContentSummaries({ contentIds }));
  }

  deleteRating(
    profileId: string,
    contentId: string,
  ): Promise<OperationResponse> {
    return firstValueFrom(
      this.ratingGrpc.deleteRating({ profileId, contentId }),
    );
  }
}
