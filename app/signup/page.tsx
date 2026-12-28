import { Suspense } from 'react';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth/auth-form';
import { AUTH_COOKIE_NAME } from '@/lib/auth/jwt';
import { getAdminFromToken } from '@/lib/auth/session';
import { getSafeRedirectPath } from '@/lib/utils/format';

export const metadata: Metadata = { title: 'Create account · Runway Admin' };

type SP = Promise<{ next?: string | string[] }>;

async function SignupGate({ searchParams }: { searchParams: SP }) {
  const params = await searchParams;
  const raw = Array.isArray(params.next) ? params.next[0] : params.next;
  const nextPath = getSafeRedirectPath(raw, '/admin');
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  let ok = false;
  if (token) {
    try {
      ok = Boolean(await getAdminFromToken(token));
    } catch (error) {
      console.error('[SignupGate]', error);
    }
  }
  if (ok) redirect(nextPath);
  return <AuthForm mode="signup" nextPath={nextPath} />;
}

export default function SignupPage({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-bg" />}>
      <SignupGate searchParams={searchParams} />
    </Suspense>
  );
}

