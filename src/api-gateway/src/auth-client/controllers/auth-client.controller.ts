import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpException,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { AuthClientService } from '../services/auth-client.service';
import type { Request, Response, CookieOptions } from 'express';

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'qtv_session';
const SESSION_COOKIE_SECURE =
  (process.env.SESSION_COOKIE_SECURE || 'true') === 'true';
const SESSION_COOKIE_SAMESITE = process.env.SESSION_COOKIE_SAMESITE || 'Strict';

@Controller()
export class AuthClientController {
  constructor(private readonly authClientService: AuthClientService) {}

  @Post('auth/register')
  async register(
    @Body() body: { name: string; email: string; password: string },
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await this.authClientService.registerUser(
      body.name,
      body.email,
      body.password,
    );
    const unwrapped = this.unwrap(session, HttpStatus.BAD_REQUEST);
    this.setSessionCookie(response, unwrapped);
    return this.toPublicSessionResponse(unwrapped);
  }

  @Post('auth/login')
  async login(
    @Body() body: { email: string; password: string },
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await this.authClientService.login(
      body.email,
      body.password,
    );
    const unwrapped = this.unwrap(session, HttpStatus.UNAUTHORIZED);
    this.setSessionCookie(response, unwrapped);
    return this.toPublicSessionResponse(unwrapped);
  }

  @Post('auth/logout')
  async logout(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const token = this.extractToken(request, authorization);
    const operation = await this.authClientService.logout(token);
    const unwrapped = this.unwrap(operation, HttpStatus.UNAUTHORIZED);
    this.clearSessionCookie(response);
    return unwrapped;
  }

  @Get('auth/session/validate')
  async validateSession(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
  ) {
    const response = await this.authClientService.validateToken(
      this.extractToken(request, authorization),
    );

    if (!response.isValid) {
      throw new HttpException(
        response.errorMessage || 'Sesión inválida',
        HttpStatus.UNAUTHORIZED,
      );
    }

    return response;
  }

  @Patch('auth/credentials')
  async updateCredentials(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Body()
    body: { currentPassword: string; newEmail?: string; newPassword?: string },
  ) {
    const response = await this.authClientService.updateCredentials(
      this.extractToken(request, authorization),
      body.currentPassword,
      body.newEmail || '',
      body.newPassword || '',
    );
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Get('profiles')
  async listProfiles(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
  ) {
    const response = await this.authClientService.listProfiles(
      this.extractToken(request, authorization),
    );
    const unwrapped = this.unwrap(response, HttpStatus.UNAUTHORIZED);
    return {
      ...unwrapped,
      profiles: unwrapped.profiles ?? [],
    };
  }

  @Post('profiles')
  async createProfile(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Body()
    body: { displayName: string; avatarUrl?: string; maturityLevel?: string },
  ) {
    const response = await this.authClientService.createProfile(
      this.extractToken(request, authorization),
      body.displayName,
      body.avatarUrl || '',
      body.maturityLevel || 'GENERAL',
    );
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Patch('profiles/:id')
  async updateProfile(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('id') profileId: string,
    @Body()
    body: { displayName: string; avatarUrl?: string; maturityLevel?: string },
  ) {
    const response = await this.authClientService.updateProfile(
      this.extractToken(request, authorization),
      profileId,
      body.displayName,
      body.avatarUrl || '',
      body.maturityLevel || 'GENERAL',
    );
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Patch('profiles/:id/parental-pin')
  async setProfileParentalPin(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('id') profileId: string,
    @Body() body: { pin: string },
  ) {
    const response = await this.authClientService.setProfileParentalPin(
      this.extractToken(request, authorization),
      profileId,
      body.pin,
    );
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Delete('profiles/:id/parental-pin')
  async clearProfileParentalPin(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('id') profileId: string,
  ) {
    const response = await this.authClientService.clearProfileParentalPin(
      this.extractToken(request, authorization),
      profileId,
    );
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Delete('profiles/:id')
  async deleteProfile(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Param('id') profileId: string,
  ) {
    const response = await this.authClientService.deleteProfile(
      this.extractToken(request, authorization),
      profileId,
    );
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Post('profiles/:id/select')
  async selectProfile(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Param('id') profileId: string,
  ) {
    const selectResponse = await this.authClientService.selectProfile(
      this.extractToken(request, authorization),
      profileId,
    );
    const unwrapped = this.unwrap(selectResponse, HttpStatus.BAD_REQUEST);
    this.setSessionCookie(response, {
      ...unwrapped,
      cookieName: SESSION_COOKIE_NAME,
      cookieOptions: JSON.stringify({
        httpOnly: true,
        secure: SESSION_COOKIE_SECURE,
        sameSite: SESSION_COOKIE_SAMESITE,
        path: '/',
      }),
    });
    return this.toPublicSelectProfileResponse(unwrapped);
  }

  private unwrap<T extends { success?: boolean; errorMessage?: string }>(
    response: T,
    failureStatus: HttpStatus,
  ): T {
    if (response.success === false) {
      throw new HttpException(
        response.errorMessage || 'Operación rechazada',
        failureStatus,
      );
    }

    return response;
  }

  private extractBearerToken(authorization = ''): string {
    const [scheme, token] = authorization.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw new HttpException(
        'Se requiere token Bearer',
        HttpStatus.UNAUTHORIZED,
      );
    }

    return token;
  }

  private extractToken(request: Request, authorization = ''): string {
    const bearerToken = this.tryExtractBearerToken(authorization);
    if (bearerToken) {
      return bearerToken;
    }

    const cookies = this.parseCookies(request.headers.cookie || '');
    const cookieToken = cookies[SESSION_COOKIE_NAME];

    if (!cookieToken) {
      throw new HttpException(
        'Se requiere token de sesión',
        HttpStatus.UNAUTHORIZED,
      );
    }

    return cookieToken;
  }

  private tryExtractBearerToken(authorization = ''): string | null {
    const [scheme, token] = authorization.split(' ');
    if (scheme === 'Bearer' && token) {
      return token;
    }

    return null;
  }

  private parseCookies(cookieHeader: string): Record<string, string> {
    return cookieHeader
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .reduce<Record<string, string>>((cookies, entry) => {
        const separatorIndex = entry.indexOf('=');
        if (separatorIndex === -1) {
          return cookies;
        }

        const key = entry.slice(0, separatorIndex).trim();
        const value = decodeURIComponent(
          entry.slice(separatorIndex + 1).trim(),
        );
        cookies[key] = value;
        return cookies;
      }, {});
  }

  private setSessionCookie(
    response: Response,
    session: {
      accessToken?: string;
      cookieName?: string;
      cookieOptions?: string;
    },
  ) {
    if (!session.accessToken || !session.cookieName) {
      return;
    }

    const parsedOptions = this.parseCookieOptions(session.cookieOptions);
    response.cookie(session.cookieName, session.accessToken, parsedOptions);
  }

  private clearSessionCookie(response: Response) {
    response.clearCookie(SESSION_COOKIE_NAME, {
      path: '/',
      secure: SESSION_COOKIE_SECURE,
      sameSite: SESSION_COOKIE_SAMESITE as CookieOptions['sameSite'],
    });
  }

  private parseCookieOptions(rawCookieOptions = ''): CookieOptions {
    try {
      return JSON.parse(rawCookieOptions) as CookieOptions;
    } catch {
      return { httpOnly: true, path: '/' };
    }
  }

  private toPublicSessionResponse(session: {
    success: boolean;
    userId: string;
    sessionId: string;
    expiresAt: unknown;
    errorMessage: string;
  }) {
    return {
      success: session.success,
      userId: session.userId,
      sessionId: session.sessionId,
      expiresAt: session.expiresAt,
      errorMessage: session.errorMessage,
    };
  }

  private toPublicSelectProfileResponse(response: {
    success: boolean;
    activeProfileId: string;
    expiresAt?: unknown;
    errorMessage: string;
  }) {
    return {
      success: response.success,
      activeProfileId: response.activeProfileId,
      expiresAt: response.expiresAt,
      errorMessage: response.errorMessage,
    };
  }
}
