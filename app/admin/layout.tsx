import { Suspense, type ReactNode } from 'react';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/admin/admin-shell';
import { AUTH_COOKIE_NAME } from '@/lib/auth/jwt';
import { getAdminFromToken } from '@/lib/auth/session';
import { getMongoDbName } from '@/lib/db/mongoose';

async function ProtectedAdminGate({ children }: { children: ReactNode }) {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) redirect('/login');

  let admin = null;
  let dbError = false;
  try {
    admin = await getAdminFromToken(token);
  } catch (error) {
    console.error('[ProtectedAdminGate]', error);
    dbError = true;
  }

  if (dbError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg px-6">
        <div className="max-w-md rounded-xl border border-border bg-surface p-8 text-center">
          <h1 className="text-lg font-semibold text-ink">MongoDB unavailable</h1>
          <p className="mt-2 text-sm text-muted">
            Could not verify your session against database{' '}
            <code className="font-mono">{getMongoDbName()}</code>.
          </p>
          <Link
            href="/admin"
            className="mt-5 inline-flex h-9 items-center rounded-lg bg-ink px-4 text-sm font-medium text-white"
          >
            Retry
          </Link>
        </div>
      </main>
    );
  }

  if (!admin) redirect('/login');

  return (
    <AdminShell
      admin={{ id: admin.id, name: admin.name, email: admin.email, role: admin.role }}
      databaseName={getMongoDbName()}
    >
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen bg-bg">
          <div className="hidden w-[252px] border-r border-border bg-surface lg:block" />
          <div className="flex-1 p-8">
            <div className="h-8 w-56 animate-pulse rounded bg-subtle" />
          </div>
        </div>
      }
    >
      <ProtectedAdminGate>{children}</ProtectedAdminGate>
    </Suspense>
  );
}

