import bcrypt from 'bcryptjs';
import { type NextRequest } from 'next/server';
import { signAdminToken } from '@/lib/auth/jwt';
import { attachAuthCookie, isSecureRequest } from '@/lib/auth/session';
import { connectDB } from '@/lib/db/mongoose';
import { Admin } from '@/lib/models';
import {
  handleApiError,
  jsonError,
  jsonOk,
  readJsonBody,
  validationError,
} from '@/lib/utils/api';
import { loginSchema } from '@/lib/validation/schemas';

export async function POST(request: NextRequest) {
  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = loginSchema.safeParse(bodyResult.data);
  if (!parsed.success) return validationError(parsed.error);

  const { email, password, rememberMe } = parsed.data;

  try {
    await connectDB();
    const admin = await Admin.findOne({ email }).select('+passwordHash');

    if (!admin || !admin.isActive) {
      return jsonError('Invalid email or password.', 401);
    }

    const ok = await bcrypt.compare(password, admin.passwordHash);
    if (!ok) {
      return jsonError('Invalid email or password.', 401);
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    const { token, expiresAt, maxAgeSeconds } = await signAdminToken(
      {
        sub: admin._id.toString(),
        email: admin.email,
        name: admin.name,
        role: admin.role,
        remember: rememberMe,
      },
      rememberMe,
    );

    const response = jsonOk({
      admin: {
        id: admin._id.toString(),
        name: admin.name,
        email: admin.email,
        role: admin.role,
        isActive: admin.isActive,
        lastLoginAt: admin.lastLoginAt.toISOString(),
        createdAt: admin.createdAt.toISOString(),
      },
    });
    attachAuthCookie(response, token, expiresAt, maxAgeSeconds, isSecureRequest(request));
    return response;
  } catch (error) {
    return handleApiError('POST /api/auth/login', error);
  }
}

