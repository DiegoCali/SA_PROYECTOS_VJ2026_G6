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
} from '@nestjs/common';
import { AuthClientService } from './auth-client.service';

@Controller()
export class AuthClientController {
  constructor(private readonly authClientService: AuthClientService) {}

  @Post('auth/register')
  async register(@Body() body: { name: string; email: string; password: string }) {
    const response = await this.authClientService.registerUser(body.name, body.email, body.password);
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Post('auth/login')
  async login(@Body() body: { email: string; password: string }) {
    const response = await this.authClientService.login(body.email, body.password);
    return this.unwrap(response, HttpStatus.UNAUTHORIZED);
  }

  @Post('auth/logout')
  async logout(@Headers('authorization') authorization: string) {
    const response = await this.authClientService.logout(this.extractBearerToken(authorization));
    return this.unwrap(response, HttpStatus.UNAUTHORIZED);
  }

  @Get('auth/session/validate')
  async validateSession(@Headers('authorization') authorization: string) {
    const response = await this.authClientService.validateToken(this.extractBearerToken(authorization));

    if (!response.isValid) {
      throw new HttpException(response.errorMessage || 'Sesión inválida', HttpStatus.UNAUTHORIZED);
    }

    return response;
  }

  @Patch('auth/credentials')
  async updateCredentials(
    @Headers('authorization') authorization: string,
    @Body() body: { currentPassword: string; newEmail?: string; newPassword?: string },
  ) {
    const response = await this.authClientService.updateCredentials(
      this.extractBearerToken(authorization),
      body.currentPassword,
      body.newEmail || '',
      body.newPassword || '',
    );
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Get('profiles')
  async listProfiles(@Headers('authorization') authorization: string) {
    const response = await this.authClientService.listProfiles(this.extractBearerToken(authorization));
    return this.unwrap(response, HttpStatus.UNAUTHORIZED);
  }

  @Post('profiles')
  async createProfile(
    @Headers('authorization') authorization: string,
    @Body() body: { displayName: string; avatarUrl?: string; maturityLevel?: string },
  ) {
    const response = await this.authClientService.createProfile(
      this.extractBearerToken(authorization),
      body.displayName,
      body.avatarUrl || '',
      body.maturityLevel || 'GENERAL',
    );
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Patch('profiles/:id')
  async updateProfile(
    @Headers('authorization') authorization: string,
    @Param('id') profileId: string,
    @Body() body: { displayName: string; avatarUrl?: string; maturityLevel?: string },
  ) {
    const response = await this.authClientService.updateProfile(
      this.extractBearerToken(authorization),
      profileId,
      body.displayName,
      body.avatarUrl || '',
      body.maturityLevel || 'GENERAL',
    );
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Delete('profiles/:id')
  async deleteProfile(@Headers('authorization') authorization: string, @Param('id') profileId: string) {
    const response = await this.authClientService.deleteProfile(this.extractBearerToken(authorization), profileId);
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  @Post('profiles/:id/select')
  async selectProfile(@Headers('authorization') authorization: string, @Param('id') profileId: string) {
    const response = await this.authClientService.selectProfile(this.extractBearerToken(authorization), profileId);
    return this.unwrap(response, HttpStatus.BAD_REQUEST);
  }

  private unwrap<T extends { success?: boolean; errorMessage?: string }>(response: T, failureStatus: HttpStatus): T {
    if (response.success === false) {
      throw new HttpException(response.errorMessage || 'Operación rechazada', failureStatus);
    }

    return response;
  }

  private extractBearerToken(authorization = ''): string {
    const [scheme, token] = authorization.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw new HttpException('Se requiere token Bearer', HttpStatus.UNAUTHORIZED);
    }

    return token;
  }
}
