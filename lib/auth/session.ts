import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { connectDB, isValidObjectId } from '@/lib/db/mongoose';
import { Admin, type AdminRole } from '@/lib/models';
import { AUTH_COOKIE_NAME, verifyAdminToken } from './jwt';

export interface PublicAdmin {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: string;
  createdAt: string;
}

export function isSecureRequest(request: Request): boolean {
  const forwarded = request.headers.get('x-forwarded-proto');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim().toLowerCase() === 'https';
  }
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function attachAuthCookie(
  response: NextResponse,
  token: string,
  expiresAt: Date,
  maxAgeSeconds: number,
  secure: boolean,
): void {
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    expires: expiresAt,
    maxAge: maxAgeSeconds,
  });
}

export function clearAuthCookie(response: NextResponse, secure: boolean): void {
  response.cookies.set(AUTH_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 0,
  });
}

export async function getAdminFromToken(
  token: string | undefined,
): Promise<PublicAdmin | null> {
  if (!token) return null;
  const payload = await verifyAdminToken(token);
  if (!payload || !isValidObjectId(payload.sub)) return null;

  await connectDB();
  const admin = await Admin.findById(payload.sub)
    .select('name email role isActive lastLoginAt createdAt')
    .lean();

  if (!admin || !admin.isActive) return null;

  return {
    id: admin._id.toString(),
    name: admin.name,
    email: admin.email,
    role: admin.role,
    isActive: admin.isActive,
    lastLoginAt: admin.lastLoginAt.toISOString(),
    createdAt: admin.createdAt.toISOString(),
  };
}

export async function requireAdmin(
  request: NextRequest,
): Promise<
  | { ok: true; admin: PublicAdmin }
  | { ok: false; response: NextResponse }
> {
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!token) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Authentication required.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } },
      ),
    };
  }

  try {
    const admin = await getAdminFromToken(token);
    if (!admin) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Invalid or expired session.' },
          { status: 401, headers: { 'Cache-Control': 'no-store' } },
        ),
      };
    }
    return { ok: true, admin };
  } catch (error) {
    console.error('[requireAdmin]', error);
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Unable to verify session against MongoDB.' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      ),
    };
  }
}

