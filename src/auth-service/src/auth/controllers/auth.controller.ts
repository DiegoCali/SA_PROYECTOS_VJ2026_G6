import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { AuthService } from '../services/auth.service';

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @GrpcMethod('AuthService', 'RegisterUser')
  async registerUser(request: { name: string; email: string; password: string }) {
    return this.handleSession(() => this.authService.registerUser(request.name, request.email, request.password));
  }

  @GrpcMethod('AuthService', 'Login')
  async login(request: { email: string; password: string }) {
    return this.handleSession(() => this.authService.login(request.email, request.password));
  }

  @GrpcMethod('AuthService', 'Logout')
  async logout(request: { token: string }) {
    return this.handleOperation(() => this.authService.logout(request.token));
  }

  @GrpcMethod('AuthService', 'ValidateToken')
  async validateToken(request: { token: string }) {
    return this.authService.validateToken(request.token);
  }

  @GrpcMethod('AuthService', 'UpdateCredentials')
  async updateCredentials(request: { token: string; currentPassword: string; newEmail: string; newPassword: string }) {
    return this.handleOperation(() =>
      this.authService.updateCredentials(request.token, request.currentPassword, request.newEmail, request.newPassword),
    );
  }

  @GrpcMethod('AuthService', 'ListProfiles')
  async listProfiles(request: { token: string }) {
    try {
      const profiles = await this.authService.listProfiles(request.token);
      return { success: true, profiles, errorMessage: '' };
    } catch (error) {
      return { success: false, profiles: [], errorMessage: (error as Error).message };
    }
  }

  @GrpcMethod('AuthService', 'CreateProfile')
  async createProfile(request: { token: string; displayName: string; avatarUrl: string; maturityLevel: string }) {
    return this.handleProfile(() =>
      this.authService.createProfile(request.token, request.displayName, request.avatarUrl, request.maturityLevel),
    );
  }

  @GrpcMethod('AuthService', 'UpdateProfile')
  async updateProfile(request: {
    token: string;
    profileId: string;
    displayName: string;
    avatarUrl: string;
    maturityLevel: string;
  }) {
    return this.handleProfile(() =>
      this.authService.updateProfile(
        request.token,
        request.profileId,
        request.displayName,
        request.avatarUrl,
        request.maturityLevel,
      ),
    );
  }

  @GrpcMethod('AuthService', 'SetProfileParentalPin')
  async setProfileParentalPin(request: { token: string; profileId: string; pin: string }) {
    return this.handleOperation(() => this.authService.setProfileParentalPin(request.token, request.profileId, request.pin));
  }

  @GrpcMethod('AuthService', 'ClearProfileParentalPin')
  async clearProfileParentalPin(request: { token: string; profileId: string }) {
    return this.handleOperation(() => this.authService.clearProfileParentalPin(request.token, request.profileId));
  }

  @GrpcMethod('AuthService', 'CheckParentalAccess')
  async checkParentalAccess(request: { token: string; contentRating: string; pin: string }) {
    try {
      return await this.authService.checkParentalAccess(request.token, request.contentRating, request.pin);
    } catch (error) {
      return { success: false, allowed: false, requiresPin: false, errorMessage: (error as Error).message };
    }
  }

  @GrpcMethod('AuthService', 'DeleteProfile')
  async deleteProfile(request: { token: string; profileId: string }) {
    return this.handleOperation(() => this.authService.deleteProfile(request.token, request.profileId));
  }

  @GrpcMethod('AuthService', 'SelectProfile')
  async selectProfile(request: { token: string; profileId: string }) {
    try {
      return await this.authService.selectProfile(request.token, request.profileId);
    } catch (error) {
      return { success: false, activeProfileId: '', accessToken: '', expiresAt: 0, errorMessage: (error as Error).message };
    }
  }

  @GrpcMethod('AuthService', 'GetUser')
  async getUser(request: { userId: string }) {
    try {
      const user = await this.authService.findUserById(request.userId);
      if (!user) {
        return { userId: '', name: '', email: '', rol: '', errorMessage: 'Usuario no encontrado' };
      }
      return { userId: user.id, name: user.nombre, email: user.correo, rol: user.rol, errorMessage: '' };
    } catch (error) {
      return { userId: '', name: '', email: '', errorMessage: (error as Error).message };
    }
  }

  @GrpcMethod('AuthService', 'ListUsers')
  async listUsers() {
    try {
      const users = await this.authService.listUsers();
      return { users, errorMessage: '' };
    } catch (error) {
      return { users: [], errorMessage: (error as Error).message };
    }
  }

  @GrpcMethod('AuthService', 'GetAuthAuditLog')
  async getAuthAuditLog(request: { accion: string; desde: string; hasta: string; page: number; limit: number }) {
    return this.authService.getAuthAuditLog({
      accion: request.accion || undefined,
      desde: request.desde || undefined,
      hasta: request.hasta || undefined,
      page: request.page || 1,
      limit: request.limit || 20,
    });
  }

  private async handleSession(work: () => Promise<unknown>) {
    try {
      return await work();
    } catch (error) {
      return {
        success: false,
        userId: '',
        sessionId: '',
        accessToken: '',
        expiresAt: 0,
        cookieName: '',
        cookieOptions: '',
        errorMessage: (error as Error).message,
      };
    }
  }

  private async handleOperation(work: () => Promise<unknown>) {
    try {
      return await work();
    } catch (error) {
      return { success: false, errorMessage: (error as Error).message };
    }
  }

  private async handleProfile(work: () => Promise<unknown>) {
    try {
      const profile = await work();
      return { success: true, profile, errorMessage: '' };
    } catch (error) {
      return { success: false, profile: undefined, errorMessage: (error as Error).message };
    }
  }
}
