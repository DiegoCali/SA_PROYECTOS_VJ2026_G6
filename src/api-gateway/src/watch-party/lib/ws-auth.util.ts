import type { Socket } from 'socket.io';

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'qtv_session';

/**
 * Extrae el userId (claim `sub`) del handshake de un socket.
 *
 * Reutiliza el mismo patrón que el resto del api-gateway
 * (subscription-client.controller.ts): acepta el token vía `handshake.auth.token`
 * o vía la cookie de sesión, y decodifica el payload del JWT.
 *
 * NOTA: igual que el resto del gateway, esto NO verifica la firma del token.
 * Si se quiere endurecer, validar contra auth-service (AuthClientService).
 */
export function extractUserIdFromSocket(client: Socket): string | null {
  const token = extractToken(client);
  if (!token) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(token.split('.')[1], 'base64url').toString(),
    ) as { sub?: string };
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

function extractToken(client: Socket): string | null {
  const authToken = (client.handshake.auth as { token?: string } | undefined)
    ?.token;
  if (authToken) {
    return stripBearer(authToken);
  }

  const headerAuth = client.handshake.headers.authorization;
  if (headerAuth) {
    const bearer = stripBearer(headerAuth);
    if (bearer) return bearer;
  }

  const cookies = parseCookies(client.handshake.headers.cookie || '');
  return cookies[SESSION_COOKIE_NAME] || null;
}

function stripBearer(value: string): string | null {
  const [scheme, token] = value.split(' ');
  if (scheme === 'Bearer' && token) return token;
  // Permite pasar el token "pelado" en handshake.auth.token.
  if (!token && scheme) return scheme;
  return null;
}

function parseCookies(cookieHeader: string): Record<string, string> {
  return cookieHeader
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce<Record<string, string>>((cookies, entry) => {
      const separatorIndex = entry.indexOf('=');
      if (separatorIndex === -1) return cookies;
      const key = entry.slice(0, separatorIndex).trim();
      const value = decodeURIComponent(entry.slice(separatorIndex + 1).trim());
      cookies[key] = value;
      return cookies;
    }, {});
}
