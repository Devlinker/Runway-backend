import { type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { jsonOk } from '@/lib/utils/api';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  return jsonOk({ admin: auth.admin });
}

