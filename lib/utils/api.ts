import 'server-only';
import { NextResponse } from 'next/server';
import { z, type ZodError } from 'zod';
import { isDuplicateKeyError } from '@/lib/db/mongoose';

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export function jsonError(
  error: string,
  status = 400,
  fieldErrors?: Record<string, string[] | undefined>,
) {
  return NextResponse.json(
    fieldErrors ? { error, fieldErrors } : { error },
    { status, headers: { 'Cache-Control': 'no-store' } },
  );
}

export function validationError(error: ZodError) {
  const fieldErrors = z.flattenError(error).fieldErrors;
  const firstMsg = Object.values(fieldErrors).flat().find(Boolean);
  return jsonError(
    typeof firstMsg === 'string'
      ? firstMsg
      : 'Please check the form fields and try again.',
    400,
    fieldErrors,
  );
}

export async function readJsonBody(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    const data = await request.json();
    return { ok: true, data };
  } catch {
    return { ok: false, response: jsonError('Invalid JSON request body.', 400) };
  }
}

export function handleApiError(
  context: string,
  error: unknown,
  duplicateMessage?: string,
) {
  if (isDuplicateKeyError(error)) {
    return jsonError(
      duplicateMessage ?? 'A record with that unique value already exists.',
      409,
    );
  }
  console.error(`[${context}]`, error);
  return jsonError(
    'Database error occurred. Please check MongoDB connectivity and try again.',
    500,
  );
}

