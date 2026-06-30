import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import * as NestMicroservices from '@nestjs/microservices';
import { Observable, firstValueFrom } from 'rxjs';

type ClientGrpc = NestMicroservices.ClientGrpc;

export interface AuthSessionResponse {
  success: boolean;
  userId: string;
  sessionId: string;
  accessToken: string;
  expiresAt: number;
  cookieName: string;
  cookieOptions: string;
  errorMessage: string;
}

export interface OperationResponse {
  success: boolean;
  errorMessage: string;
}

export interface TokenResponse {
  isValid: boolean;
  userId: string;
  sessionId: string;
  activeProfileId: string;
  rol: string;
  errorMessage: string;
}

export interface Profile {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl: string;
  maturityLevel: string;
  hasParentalPin: boolean;
  createdAt: number;
}

export interface ProfileResponse {
  success: boolean;
  profile?: Profile;
  errorMessage: string;
}

export interface ListProfilesResponse {
  success: boolean;
  profiles: Profile[];
  errorMessage: string;
}

export interface SelectProfileResponse {
  success: boolean;
  activeProfileId: string;
  accessToken: string;
  expiresAt: number;
  errorMessage: string;
}

export interface ParentalAccessResponse {
  success: boolean;
  allowed: boolean;
  requiresPin: boolean;
  errorMessage: string;
}

interface AuthServiceGrpc {
  registerUser(request: {
    name: string;
    email: string;
    password: string;
  }): Observable<AuthSessionResponse>;
  login(request: {
    email: string;
    password: string;
  }): Observable<AuthSessionResponse>;
  logout(request: { token: string }): Observable<OperationResponse>;
  validateToken(request: { token: string }): Observable<TokenResponse>;
  updateCredentials(request: {
    token: string;
    currentPassword: string;
    newEmail: string;
    newPassword: string;
  }): Observable<OperationResponse>;
  listProfiles(request: { token: string }): Observable<ListProfilesResponse>;
  createProfile(request: {
    token: string;
    displayName: string;
    avatarUrl: string;
    maturityLevel: string;
  }): Observable<ProfileResponse>;
  updateProfile(request: {
    token: string;
    profileId: string;
    displayName: string;
    avatarUrl: string;
    maturityLevel: string;
  }): Observable<ProfileResponse>;
  setProfileParentalPin(request: {
    token: string;
    profileId: string;
    pin: string;
  }): Observable<OperationResponse>;
  clearProfileParentalPin(request: {
    token: string;
    profileId: string;
  }): Observable<OperationResponse>;
  checkParentalAccess(request: {
    token: string;
    contentRating: string;
    pin: string;
  }): Observable<ParentalAccessResponse>;
  deleteProfile(request: {
    token: string;
    profileId: string;
  }): Observable<OperationResponse>;
  selectProfile(request: {
    token: string;
    profileId: string;
  }): Observable<SelectProfileResponse>;
  getUser(request: { userId: string }): Observable<{
    userId: string;
    name: string;
    email: string;
    errorMessage: string;
    rol: string;
  }>;
  listUsers(request: {}): Observable<{
    users: { userId: string; name: string; email: string; rol: string }[];
    errorMessage: string;
  }>;
  getAuthAuditLog(request: {
    accion?: string;
    desde?: string;
    hasta?: string;
    page?: number;
    limit?: number;
  }): Observable<GetAuthAuditLogResponse>;
}

export interface UserBasic {
  userId: string;
  name: string;
  email: string;
  rol: string;
}

export interface AuthAuditEntry {
  id: string;
  timestamp: string;
  accion: string;
  usuarioId: string;
  usuarioNombre: string;
  detalle: string;
}

export interface GetAuthAuditLogResponse {
  success: boolean;
  data: AuthAuditEntry[];
  total: number;
  errorMessage: string;
}

@Injectable()
export class AuthClientService implements OnModuleInit {
  private authServiceGrpc: AuthServiceGrpc;

  constructor(@Inject('AUTH_SERVICE') private readonly client: ClientGrpc) {}

  onModuleInit() {
    this.authServiceGrpc =
      this.client.getService<AuthServiceGrpc>('AuthService');
  }

  registerUser(
    name: string,
    email: string,
    password: string,
  ): Promise<AuthSessionResponse> {
    return firstValueFrom(
      this.authServiceGrpc.registerUser({ name, email, password }),
    );
  }

  login(email: string, password: string): Promise<AuthSessionResponse> {
    return firstValueFrom(this.authServiceGrpc.login({ email, password }));
  }

  logout(token: string): Promise<OperationResponse> {
    return firstValueFrom(this.authServiceGrpc.logout({ token }));
  }

  validateToken(token: string): Promise<TokenResponse> {
    return firstValueFrom(this.authServiceGrpc.validateToken({ token }));
  }

  async getActiveProfileId(token: string): Promise<string> {
    const response = await this.validateToken(token);
    return response.activeProfileId || '';
  }

  updateCredentials(
    token: string,
    currentPassword: string,
    newEmail = '',
    newPassword = '',
  ): Promise<OperationResponse> {
    return firstValueFrom(
      this.authServiceGrpc.updateCredentials({
        token,
        currentPassword,
        newEmail,
        newPassword,
      }),
    );
  }

  listProfiles(token: string): Promise<ListProfilesResponse> {
    return firstValueFrom(this.authServiceGrpc.listProfiles({ token }));
  }

  createProfile(
    token: string,
    displayName: string,
    avatarUrl = '',
    maturityLevel = 'GENERAL',
  ): Promise<ProfileResponse> {
    return firstValueFrom(
      this.authServiceGrpc.createProfile({
        token,
        displayName,
        avatarUrl,
        maturityLevel,
      }),
    );
  }

  updateProfile(
    token: string,
    profileId: string,
    displayName: string,
    avatarUrl = '',
    maturityLevel = 'GENERAL',
  ): Promise<ProfileResponse> {
    return firstValueFrom(
      this.authServiceGrpc.updateProfile({
        token,
        profileId,
        displayName,
        avatarUrl,
        maturityLevel,
      }),
    );
  }

  setProfileParentalPin(
    token: string,
    profileId: string,
    pin: string,
  ): Promise<OperationResponse> {
    return firstValueFrom(
      this.authServiceGrpc.setProfileParentalPin({
        token,
        profileId,
        pin,
      }),
    );
  }

  clearProfileParentalPin(
    token: string,
    profileId: string,
  ): Promise<OperationResponse> {
    return firstValueFrom(
      this.authServiceGrpc.clearProfileParentalPin({
        token,
        profileId,
      }),
    );
  }

  checkParentalAccess(
    token: string,
    contentRating: string,
    pin = '',
  ): Promise<ParentalAccessResponse> {
    return firstValueFrom(
      this.authServiceGrpc.checkParentalAccess({
        token,
        contentRating,
        pin,
      }),
    );
  }

  deleteProfile(token: string, profileId: string): Promise<OperationResponse> {
    return firstValueFrom(
      this.authServiceGrpc.deleteProfile({ token, profileId }),
    );
  }

  selectProfile(
    token: string,
    profileId: string,
  ): Promise<SelectProfileResponse> {
    return firstValueFrom(
      this.authServiceGrpc.selectProfile({ token, profileId }),
    );
  }

  getUser(userId: string): Promise<{
    userId: string;
    name: string;
    email: string;
    errorMessage: string;
    rol: string;
  }> {
    return firstValueFrom(this.authServiceGrpc.getUser({ userId }));
  }

  listUsers(): Promise<{ users: UserBasic[]; errorMessage: string }> {
    return firstValueFrom(this.authServiceGrpc.listUsers({}));
  }

  getAuthAuditLog(filters: {
    accion?: string;
    desde?: string;
    hasta?: string;
    page?: number;
    limit?: number;
  }): Promise<GetAuthAuditLogResponse> {
    return firstValueFrom(this.authServiceGrpc.getAuthAuditLog(filters));
  }
}
