export interface UserRecord {
  id: string;
  nombre: string;
  correo: string;
  contrasena_hash: string;
  estado: string;
  rol: string;
}

export interface SessionRecord {
  id: string;
  usuario_id: string;
  hash_token: string;
  expires_on: Date;
  revocado_en: Date | null;
  active_profile_id: string | null;
}

export interface ProfileRecord {
  id: string;
  usuario_id: string;
  nombre_visible: string;
  url_avatar: string | null;
  nivel_madurez: string;
  pin_parental_hash: string | null;
  create_at: Date;
}

export interface JwtPayload {
  sub: string;
  sid: string;
  rol: string;
  activeProfileId?: string;
  iss?: string;
  aud?: string;
  iat?: number;
  exp?: number;
}
