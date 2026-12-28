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
import { signupSchema } from '@/lib/validation/schemas';

export async function POST(request: NextRequest) {
  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = signupSchema.safeParse(bodyResult.data);
  if (!parsed.success) return validationError(parsed.error);

  const { name, email, password } = parsed.data;

  try {
    await connectDB();
    const existing = await Admin.findOne({ email }).select('_id').lean();
    if (existing) {
      return jsonError('An admin account with this email already exists.', 409, {
        email: ['An admin account with this email already exists.'],
      });
    }

    const adminCount = await Admin.countDocuments();
    const role = adminCount === 0 ? 'super_admin' : 'admin';
    const passwordHash = await bcrypt.hash(password, 12);

    const admin = await Admin.create({
      name,
      email,
      passwordHash,
      role,
      isActive: true,
      lastLoginAt: new Date(),
    });

    const { token, expiresAt, maxAgeSeconds } = await signAdminToken(
      {
        sub: admin._id.toString(),
        email: admin.email,
        name: admin.name,
        role: admin.role,
        remember: false,
      },
      false,
    );

    const response = jsonOk(
      {
        admin: {
          id: admin._id.toString(),
          name: admin.name,
          email: admin.email,
          role: admin.role,
          isActive: admin.isActive,
          lastLoginAt: admin.lastLoginAt.toISOString(),
          createdAt: admin.createdAt.toISOString(),
        },
      },
      201,
    );
    attachAuthCookie(response, token, expiresAt, maxAgeSeconds, isSecureRequest(request));
    return response;
  } catch (error) {
    return handleApiError(
      'POST /api/auth/signup',
      error,
      'An admin account with this email already exists.',
    );
  }
}

