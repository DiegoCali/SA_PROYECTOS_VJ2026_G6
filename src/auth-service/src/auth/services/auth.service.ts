import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { randomUUID, createHash } from 'crypto';
import { DatabaseService } from './database.service';
import { NotificationClientService } from './notification-client.service';
import { SubscriptionClientService } from './subscription-client.service';
import { JwtPayload, ProfileRecord, SessionRecord, UserRecord } from '../entities/types';

@Injectable()
export class AuthService {
  private readonly defaultMaxProfiles = 5;

  constructor(
    private readonly db: DatabaseService,
    private readonly configService: ConfigService,
    private readonly notificationClient: NotificationClientService,
    private readonly subscriptionClient: SubscriptionClientService,
  ) {}

  async registerUser(name: string, email: string, password: string) {
    this.ensureRegisterInput(name, email, password);
    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);

    const user = await this.db.transaction<UserRecord>(async (client) => {
      const existing = await client.query('SELECT id FROM usuarios WHERE correo = $1', [normalizedEmail]);
      if (existing.rowCount > 0) {
        throw new Error('El correo ya está registrado');
      }

      const result = await client.query<UserRecord>(
        `INSERT INTO usuarios (nombre, correo, contrasena_hash, estado)
         VALUES ($1, $2, $3, 'ACTIVO')
         RETURNING id, nombre, correo, contrasena_hash, estado, rol`,
        [name.trim(), normalizedEmail, passwordHash],
      );

      return result.rows[0];
    });

    await this.notificationClient.sendRegistrationConfirmation(user.id, user.correo, user.nombre);
    await this.subscriptionClient.ensureAccountSubscription(user.id);

    return this.createSession(user.id);
  }

  async login(email: string, password: string) {
    if (!email || !password) {
      throw new Error('Correo y contraseña son requeridos');
    }

    const user = await this.findUserByEmail(email.trim().toLowerCase());
    if (!user || user.estado !== 'ACTIVO') {
      throw new Error('Credenciales inválidas revise contraseña y correo');
    }

    const isValid = await bcrypt.compare(password, user.contrasena_hash);
    if (!isValid) {
      throw new Error('Credenciales inválidas revise contraseña y correo');
    }

    return this.createSession(user.id);
  }

  async logout(token: string) {
    const session = await this.requireSession(token);
    await this.db.query('UPDATE sesiones_usuario SET revocado_en = NOW() WHERE id = $1', [session.id]);
    return { success: true, errorMessage: '' };
  }

  async validateToken(token: string) {
    try {
      const session = await this.requireSession(token);
      const payload = jwt.verify(token, this.configService.get<string>('jwt.secret'), {
        issuer: this.configService.get<string>('jwt.issuer'),
        audience: this.configService.get<string>('jwt.audience'),
      }) as JwtPayload;

      return {
        isValid: true,
        userId: session.usuario_id,
        sessionId: session.id,
        activeProfileId: session.active_profile_id || '',
        rol: payload.rol || '',
        errorMessage: '',
      };
    } catch (error) {
      return {
        isValid: false,
        userId: '',
        sessionId: '',
        activeProfileId: '',
        rol: '',
        errorMessage: (error as Error).message,
      };
    }
  }

  async updateCredentials(token: string, currentPassword: string, newEmail?: string, newPassword?: string) {
    const session = await this.requireSession(token);
    const user = await this.findUserById(session.usuario_id);

    if (!user) {
      throw new Error('Usuario no encontrado');
    }

    const currentOk = await bcrypt.compare(currentPassword || '', user.contrasena_hash);
    if (!currentOk) {
      throw new Error('Confirmación de contraseña inválida');
    }

    const normalizedEmail = newEmail ? newEmail.trim().toLowerCase() : user.correo;
    const passwordHash = newPassword ? await bcrypt.hash(newPassword, 12) : user.contrasena_hash;

    await this.db.query(
      `UPDATE usuarios
       SET correo = $1,
           contrasena_hash = $2,
           update_at = NOW()
       WHERE id = $3`,
      [normalizedEmail, passwordHash, user.id],
    );

    return { success: true, errorMessage: '' };
  }

  async listProfiles(token: string) {
    const session = await this.requireSession(token);
    const result = await this.db.query<ProfileRecord>(
      `SELECT id, usuario_id, nombre_visible, url_avatar, nivel_madurez, pin_parental_hash, create_at
       FROM perfiles
       WHERE usuario_id = $1
       ORDER BY create_at ASC`,
      [session.usuario_id],
    );

    return result.rows.map((profile) => this.mapProfile(profile));
  }

  async createProfile(token: string, displayName: string, avatarUrl = '', maturityLevel = 'GENERAL') {
    const session = await this.requireSession(token);
    const subscription = await this.subscriptionClient.getAccountSubscriptionStatus(session.usuario_id);

    if (!subscription.active) {
      throw new Error('La cuenta no tiene una suscripción activa');
    }

    const maxProfiles = subscription.maxProfiles || this.defaultMaxProfiles;
    const countResult = await this.db.query<{ total: string }>(
      'SELECT COUNT(*)::int AS total FROM perfiles WHERE usuario_id = $1',
      [session.usuario_id],
    );
    const currentProfiles = Number(countResult.rows[0]?.total || 0);

    if (currentProfiles >= Math.min(maxProfiles, this.defaultMaxProfiles)) {
      throw new Error('La cuenta alcanzó el límite de perfiles permitidos');
    }

    const result = await this.db.query<ProfileRecord>(
      `INSERT INTO perfiles (usuario_id, nombre_visible, url_avatar, nivel_madurez)
       VALUES ($1, $2, $3, $4)
       RETURNING id, usuario_id, nombre_visible, url_avatar, nivel_madurez, pin_parental_hash, create_at`,
      [session.usuario_id, this.requireDisplayName(displayName), avatarUrl || null, maturityLevel || 'GENERAL'],
    );

    return this.mapProfile(result.rows[0]);
  }

  async updateProfile(token: string, profileId: string, displayName: string, avatarUrl = '', maturityLevel = 'GENERAL') {
    const session = await this.requireSession(token);
    await this.requireProfileOwnership(session.usuario_id, profileId);

    const result = await this.db.query<ProfileRecord>(
      `UPDATE perfiles
       SET nombre_visible = $1,
           url_avatar = $2,
           nivel_madurez = $3
       WHERE id = $4 AND usuario_id = $5
       RETURNING id, usuario_id, nombre_visible, url_avatar, nivel_madurez, pin_parental_hash, create_at`,
      [this.requireDisplayName(displayName), avatarUrl || null, maturityLevel || 'GENERAL', profileId, session.usuario_id],
    );

    return this.mapProfile(result.rows[0]);
  }

  async setProfileParentalPin(token: string, profileId: string, pin: string) {
    const session = await this.requireSession(token);
    await this.requireProfileOwnership(session.usuario_id, profileId);
    this.requirePin(pin);

    const pinHash = await bcrypt.hash(pin, 12);
    await this.db.query(
      `UPDATE perfiles
       SET pin_parental_hash = $1
       WHERE id = $2 AND usuario_id = $3`,
      [pinHash, profileId, session.usuario_id],
    );

    return { success: true, errorMessage: '' };
  }

  async clearProfileParentalPin(token: string, profileId: string) {
    const session = await this.requireSession(token);
    await this.requireProfileOwnership(session.usuario_id, profileId);
    await this.db.query(
      `UPDATE perfiles
       SET pin_parental_hash = NULL
       WHERE id = $1 AND usuario_id = $2`,
      [profileId, session.usuario_id],
    );

    return { success: true, errorMessage: '' };
  }

  async checkParentalAccess(token: string, contentRating: string, pin = '') {
    const session = await this.requireSession(token);
    if (!session.active_profile_id) {
      throw new Error('Selecciona un perfil antes de reproducir contenido');
    }

    const result = await this.db.query<ProfileRecord>(
      `SELECT id, usuario_id, nombre_visible, url_avatar, nivel_madurez, pin_parental_hash, create_at
       FROM perfiles
       WHERE id = $1 AND usuario_id = $2`,
      [session.active_profile_id, session.usuario_id],
    );

    const profile = result.rows[0];
    if (!profile) {
      throw new Error('El perfil activo no pertenece a la cuenta autenticada');
    }

    if (!this.requiresParentalPin(profile.nivel_madurez, contentRating)) {
      return { success: true, allowed: true, requiresPin: false, errorMessage: '' };
    }

    if (!profile.pin_parental_hash) {
      return {
        success: true,
        allowed: false,
        requiresPin: true,
        errorMessage: 'Configura un PIN parental para reproducir este contenido',
      };
    }

    if (!pin) {
      return {
        success: true,
        allowed: false,
        requiresPin: true,
        errorMessage: 'PIN parental requerido',
      };
    }

    this.requirePin(pin);
    const pinOk = await bcrypt.compare(pin, profile.pin_parental_hash);
    return {
      success: true,
      allowed: pinOk,
      requiresPin: !pinOk,
      errorMessage: pinOk ? '' : 'PIN parental incorrecto',
    };
  }

  async deleteProfile(token: string, profileId: string) {
    const session = await this.requireSession(token);
    await this.requireProfileOwnership(session.usuario_id, profileId);
    await this.db.query('DELETE FROM perfiles WHERE id = $1 AND usuario_id = $2', [profileId, session.usuario_id]);
    await this.db.query(
      'UPDATE sesiones_usuario SET active_profile_id = NULL WHERE usuario_id = $1 AND active_profile_id = $2',
      [session.usuario_id, profileId],
    );
    return { success: true, errorMessage: '' };
  }

  async selectProfile(token: string, profileId: string) {
    const session = await this.requireSession(token);
    await this.requireProfileOwnership(session.usuario_id, profileId);
    await this.db.query('UPDATE sesiones_usuario SET active_profile_id = $1 WHERE id = $2', [profileId, session.id]);

    const user = await this.findUserById(session.usuario_id);
    const userRol = user?.rol || 'USER';
    const refreshedSession = { ...session, active_profile_id: profileId };
    const accessToken = this.signToken(refreshedSession, userRol);

    return {
      success: true,
      activeProfileId: profileId,
      accessToken,
      expiresAt: refreshedSession.expires_on.getTime(),
      errorMessage: '',
    };
  }

  async listUsers() {
    const result = await this.db.query<UserRecord>(
      `SELECT id, nombre, correo, contrasena_hash, estado, rol FROM usuarios WHERE estado = 'ACTIVO'`,
    );
    return result.rows.map((u) => ({ userId: u.id, name: u.nombre, email: u.correo, rol: u.rol }));
  }

  async getAuthAuditLog(filters: { accion?: string; desde?: string; hasta?: string; page?: number; limit?: number }) {
    const { accion, desde, hasta, page = 1, limit = 20 } = filters;
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIdx = 1;

    if (accion) {
      conditions.push(`accion = $${paramIdx}`);
      params.push(accion);
      paramIdx++;
    }
    if (desde) {
      conditions.push(`timestamp >= $${paramIdx}`);
      params.push(desde);
      paramIdx++;
    }
    if (hasta) {
      conditions.push(`timestamp <= $${paramIdx}`);
      params.push(hasta + ' 23:59:59.999');
      paramIdx++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;

    const unionQuery = `
      SELECT c.id, c.cambiado_en AS timestamp, 'CAMBIO_CREDENCIALES' AS accion,
             c.usuario_id,
             COALESCE(u.nombre, c.usuario_id::text, 'Sistema') AS usuario_nombre,
             CASE WHEN c.cambio_contrasena THEN 'Cambio de contrasena' ELSE 'Sin cambio de contrasena' END ||
             ', correo: ' || c.correo_anterior || ' -> ' || c.correo_nuevo AS detalle
      FROM auditoria_credenciales c
      LEFT JOIN usuarios u ON u.id = c.usuario_id
      UNION ALL
      SELECT r.id, r.cambiado_en, 'CAMBIO_ROL',
             r.usuario_objetivo_id,
             COALESCE(u2.nombre, r.usuario_objetivo_id::text, 'Sistema'),
             'Rol: ' || r.rol_anterior || ' -> ' || r.rol_nuevo ||
             COALESCE(' (por admin ' || u3.nombre || ')', '')
      FROM auditoria_roles_usuario r
      LEFT JOIN usuarios u2 ON u2.id = r.usuario_objetivo_id
      LEFT JOIN usuarios u3 ON u3.id = r.usuario_admin_id
      UNION ALL
      SELECT a.id, a.auditado_en, 'REGISTRO_USUARIO',
             COALESCE(a.usuario_responsable_id, (a.estado_nuevo ->> 'id')::uuid) AS usuario_id,
             COALESCE(u4.nombre, a.estado_nuevo ->> 'nombre', COALESCE(a.usuario_responsable_id, (a.estado_nuevo ->> 'id')::uuid)::text, 'Sistema') AS usuario_nombre,
             'Nuevo usuario registrado' AS detalle
      FROM auditoria_transaccional_auth a
      LEFT JOIN usuarios u4 ON u4.id = COALESCE(a.usuario_responsable_id, (a.estado_nuevo ->> 'id')::uuid)
      WHERE a.tabla_afectada = 'usuarios' AND a.accion = 'INSERT'
    `;

    const countResult = await this.db.query<{ total: string }>(
      `SELECT COUNT(*)::int AS total FROM (${unionQuery}) AS combined ${where}`,
      params,
    );
    const total = Number(countResult.rows[0]?.total ?? 0);

    const dataResult = await this.db.query<{
      id: string;
      timestamp: Date;
      accion: string;
      usuario_id: string;
      usuario_nombre: string;
      detalle: string;
    }>(
      `SELECT * FROM (${unionQuery}) AS combined ${where}
       ORDER BY timestamp DESC
       LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      [...params, limit, offset],
    );

    return {
      success: true,
      data: dataResult.rows.map((r) => ({
        id: r.id,
        timestamp: r.timestamp instanceof Date ? r.timestamp.toISOString() : String(r.timestamp),
        accion: r.accion,
        usuarioId: r.usuario_id || '',
        usuarioNombre: r.usuario_nombre || 'Sistema',
        detalle: r.detalle || '',
      })),
      total,
      errorMessage: '',
    };
  }

  private async createSession(userId: string) {
    const sessionId = randomUUID();
    const expiresOn = new Date(Date.now() + this.configService.get<number>('jwt.expiresInSeconds') * 1000);
    const tokenHash = this.hashTokenSeed(sessionId);

    const user = await this.findUserById(userId);
    const userRol = user?.rol || 'USER';

    const result = await this.db.query<SessionRecord>(
      `INSERT INTO sesiones_usuario (id, usuario_id, hash_token, expires_on)
       VALUES ($1, $2, $3, $4)
       RETURNING id, usuario_id, hash_token, expires_on, revocado_en, active_profile_id`,
      [sessionId, userId, tokenHash, expiresOn],
    );

    const session = result.rows[0];
    const accessToken = this.signToken(session, userRol);

    return {
      success: true,
      userId,
      sessionId,
      accessToken,
      expiresAt: expiresOn.getTime(),
      cookieName: this.configService.get<string>('session.cookieName'),
      cookieOptions: this.buildCookieOptions(),
      errorMessage: '',
    };
  }

  private signToken(session: SessionRecord, rol: string): string {
    const payload: JwtPayload = {
      sub: session.usuario_id,
      sid: session.id,
      rol,
      activeProfileId: session.active_profile_id || undefined,
    };

    return jwt.sign(payload, this.configService.get<string>('jwt.secret'), {
      expiresIn: this.configService.get<number>('jwt.expiresInSeconds'),
      issuer: this.configService.get<string>('jwt.issuer'),
      audience: this.configService.get<string>('jwt.audience'),
    });
  }

  private async requireSession(token: string): Promise<SessionRecord> {
    if (!token) {
      throw new Error('Token requerido');
    }

    const payload = jwt.verify(token, this.configService.get<string>('jwt.secret'), {
      issuer: this.configService.get<string>('jwt.issuer'),
      audience: this.configService.get<string>('jwt.audience'),
    }) as JwtPayload;

    const result = await this.db.query<SessionRecord>(
      `SELECT id, usuario_id, hash_token, expires_on, revocado_en, active_profile_id
       FROM sesiones_usuario
       WHERE id = $1 AND usuario_id = $2`,
      [payload.sid, payload.sub],
    );

    const session = result.rows[0];
    if (!session || session.revocado_en || new Date(session.expires_on).getTime() <= Date.now()) {
      throw new Error('Sesión inválida o expirada');
    }

    return session;
  }

  private async findUserByEmail(email: string): Promise<UserRecord | null> {
    const result = await this.db.query<UserRecord>(
      'SELECT id, nombre, correo, contrasena_hash, estado, rol FROM usuarios WHERE correo = $1',
      [email],
    );
    return result.rows[0] || null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const result = await this.db.query<UserRecord>(
      'SELECT id, nombre, correo, contrasena_hash, estado, rol FROM usuarios WHERE id = $1',
      [id],
    );
    return result.rows[0] || null;
  }

  private async requireProfileOwnership(userId: string, profileId: string): Promise<void> {
    const result = await this.db.query('SELECT id FROM perfiles WHERE id = $1 AND usuario_id = $2', [profileId, userId]);
    if (result.rowCount === 0) {
      throw new Error('El perfil no pertenece a la cuenta autenticada');
    }
  }

  private mapProfile(profile: ProfileRecord) {
    return {
      id: profile.id,
      userId: profile.usuario_id,
      displayName: profile.nombre_visible,
      avatarUrl: profile.url_avatar || '',
      maturityLevel: profile.nivel_madurez,
      hasParentalPin: Boolean(profile.pin_parental_hash),
      createdAt: new Date(profile.create_at).getTime(),
    };
  }

  private ensureRegisterInput(name: string, email: string, password: string) {
    if (!name?.trim() || !email?.trim() || !password) {
      throw new Error('Nombre, correo y contraseña son requeridos');
    }
    if (password.length < 8) {
      throw new Error('La contraseña debe tener al menos 8 caracteres');
    }
  }

  private requireDisplayName(displayName: string): string {
    if (!displayName?.trim()) {
      throw new Error('El nombre visible del perfil es requerido');
    }
    return displayName.trim();
  }

  private requirePin(pin: string): void {
    if (!/^\d{4}$/.test(pin || '')) {
      throw new Error('El PIN parental debe contener exactamente 4 dígitos');
    }
  }

  private requiresParentalPin(profileMaturity: string, contentRating: string): boolean {
    if ((profileMaturity || '').toUpperCase() !== 'ADOLESCENTE') {
      return false;
    }

    return this.ratingLevel(contentRating) >= this.ratingLevel('PG-13');
  }

  private ratingLevel(value: string): number {
    const normalized = (value || '').trim().toUpperCase();
    if (['G', 'GENERAL', 'APTA PARA TODO PUBLICO', 'APTA PARA TODO PÚBLICO', 'TODO PUBLICO', 'TODO PÚBLICO'].includes(normalized)) {
      return 0;
    }
    if (normalized === 'PG') {
      return 1;
    }
    if (['PG-13', '13+'].includes(normalized)) {
      return 2;
    }
    if (['R', '16+', '18+', 'ADULTO'].includes(normalized)) {
      return 3;
    }
    return 3;
  }

  private hashTokenSeed(seed: string): string {
    return createHash('sha256').update(seed).digest('hex');
  }

  private buildCookieOptions(): string {
    return JSON.stringify({
      httpOnly: true,
      secure: this.configService.get<boolean>('session.secure'),
      sameSite: this.configService.get<string>('session.sameSite'),
      path: '/',
      maxAge: this.configService.get<number>('jwt.expiresInSeconds') * 1000,
    });
  }
}
