import { type NextRequest } from 'next/server';
import { clearAuthCookie, isSecureRequest } from '@/lib/auth/session';
import { jsonOk } from '@/lib/utils/api';

export async function POST(request: NextRequest) {
  const response = jsonOk({ ok: true });
  clearAuthCookie(response, isSecureRequest(request));
  return response;
}

