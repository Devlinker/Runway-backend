'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, Field, Input } from '@/components/ui/primitives';
import { getSafeRedirectPath } from '@/lib/utils/format';

type FieldErrors = Partial<Record<'name' | 'email' | 'password' | 'confirmPassword', string[]>>;

export function AuthForm({ mode, nextPath }: { mode: 'login' | 'signup'; nextPath?: string }) {
  const router = useRouter();
  const isSignup = mode === 'signup';
  const destination = getSafeRedirectPath(nextPath, '/admin');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrors({});
    setSubmitting(true);
    try {
      const res = await fetch(isSignup ? '/api/auth/signup' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify(
          isSignup ? { name, email, password, confirmPassword } : { email, password, rememberMe },
        ),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: FieldErrors;
        admin?: { name?: string };
      };
      if (!res.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        toast.error(data.error || 'Authentication failed.');
        return;
      }
      toast.success(
        isSignup
          ? `Welcome, ${data.admin?.name || 'Admin'}.`
          : `Signed in as ${data.admin?.name || 'Admin'}.`,
      );
      router.replace(destination);
      router.refresh();
    } catch {
      toast.error('Network error. Please verify the server is running.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-5 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-ink text-sm font-bold tracking-tight text-white">
            R
          </div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted">
            Runway Lookbook Studio
          </p>
        </div>

        <Card className="p-7 shadow-xs sm:p-8">
          <div className="mb-6 space-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-ink">
              {isSignup ? 'Create admin account' : 'Sign in'}
            </h1>
            <p className="text-sm text-muted">
              {isSignup
                ? 'Register an admin to manage lookbooks, pins, products, and bundles.'
                : 'Manage Lookbook content connected to MongoDB brisk.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {isSignup && (
              <Field label="Admin name" htmlFor="name" required error={errors.name?.[0]}>
                <Input
                  id="name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-invalid={Boolean(errors.name?.length)}
                  placeholder="Alex Morgan"
                />
              </Field>
            )}

            <Field label="Email" htmlFor="email" required error={errors.email?.[0]}>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(errors.email?.length)}
                placeholder="admin@runway.store"
              />
            </Field>

            <Field label="Password" htmlFor="password" required error={errors.password?.[0]}>
              <div className="relative">
                <Input
                  id="password"
                  type={showPw ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={Boolean(errors.password?.length)}
                  className="pr-10"
                  placeholder={isSignup ? 'Minimum 8 characters' : 'Enter password'}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>

            {isSignup && (
              <Field
                label="Confirm password"
                htmlFor="confirmPassword"
                required
                error={errors.confirmPassword?.[0]}
              >
                <Input
                  id="confirmPassword"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  aria-invalid={Boolean(errors.confirmPassword?.length)}
                  placeholder="Re-enter password"
                />
              </Field>
            )}

            {!isSignup && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-black"
                />
                Remember me for 30 days
              </label>
            )}

            <Button type="submit" size="lg" loading={submitting} className="w-full">
              {isSignup ? 'Create admin account' : 'Sign in to dashboard'}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-muted">
            {isSignup ? 'Already have an account?' : 'Need an admin account?'}{' '}
            <Link
              href={isSignup ? '/login' : '/signup'}
              className="font-semibold text-ink underline-offset-4 hover:underline"
            >
              {isSignup ? 'Sign in' : 'Create one'}
            </Link>
          </p>
        </Card>
      </div>
    </main>
  );
}

