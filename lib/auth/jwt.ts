import { SignJWT, jwtVerify } from 'jose';

export const AUTH_COOKIE_NAME = 'brisk_admin_token';
export const SHORT_SESSION_SECONDS = 60 * 60 * 24; // 1 day
export const REMEMBER_SESSION_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface AdminJwtPayload {
  sub: string;
  email: string;
  name: string;
  role: 'super_admin' | 'admin';
  remember: boolean;
}

function getJwtSecretBytes(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new Error(
      'JWT_SECRET must be set in .env.local and be at least 32 characters long.',
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signAdminToken(
  payload: AdminJwtPayload,
  rememberMe: boolean,
): Promise<{ token: string; expiresAt: Date; maxAgeSeconds: number }> {
  const maxAgeSeconds = rememberMe
    ? REMEMBER_SESSION_SECONDS
    : SHORT_SESSION_SECONDS;
  const expiresAt = new Date(Date.now() + maxAgeSeconds * 1000);

  const token = await new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
    remember: rememberMe,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSeconds}s`)
    .sign(getJwtSecretBytes());

  return { token, expiresAt, maxAgeSeconds };
}

export async function verifyAdminToken(
  token: string,
): Promise<AdminJwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes(), {
      algorithms: ['HS256'],
    });
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.name !== 'string' ||
      (payload.role !== 'super_admin' && payload.role !== 'admin')
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      remember: Boolean(payload.remember),
    };
  } catch {
    return null;
  }
}

