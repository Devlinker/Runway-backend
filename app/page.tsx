import { Suspense } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { AUTH_COOKIE_NAME } from '@/lib/auth/jwt';
import { getAdminFromToken } from '@/lib/auth/session';

async function RootRedirect(): Promise<null> {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  let ok = false;
  if (token) {
    try {
      ok = Boolean(await getAdminFromToken(token));
    } catch (error) {
      console.error('[RootRedirect]', error);
    }
  }
  redirect(ok ? '/admin' : '/login');
  return null;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-bg text-sm text-muted">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…
        </main>
      }
    >
      <RootRedirect />
    </Suspense>
  );
}
