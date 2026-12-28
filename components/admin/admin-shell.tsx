'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  FolderTree,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Shirt,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn, getInitials } from '@/lib/utils/format';

const NAV_ITEMS = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/lookbooks', label: 'Lookbook Management', icon: Shirt },
  { href: '/admin/products', label: 'Product Management', icon: Package },
  { href: '/admin/categories', label: 'Category Management', icon: FolderTree },
  { href: '/admin/banners', label: 'Banner / Models', icon: ImageIcon },
  { href: '/admin/bundles', label: 'Bundle Offers', icon: Layers },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminShell({
  admin,
  databaseName,
  children,
}: {
  admin: { id: string; name: string; email: string; role: string };
  databaseName: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isActive = (href: string) =>
    href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(`${href}/`);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
      toast.success('Signed out.');
    } finally {
      router.replace('/login');
      router.refresh();
      setLoggingOut(false);
    }
  }

  const renderSidebar = (isMobile: boolean) => (
    <div className="flex h-full flex-col border-r border-border bg-surface">
      <div
        className={cn(
          'flex h-15 shrink-0 items-center border-b border-border px-4',
          !isMobile && collapsed ? 'justify-center' : 'justify-between',
        )}
      >
        <Link href="/admin" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink text-xs font-bold text-white">
            R
          </span>
          {(isMobile || !collapsed) && (
            <div className="leading-none">
              <p className="text-sm font-semibold tracking-tight text-ink">Runway</p>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                Lookbook Admin
              </p>
            </div>
          )}
        </Link>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1 text-muted hover:bg-subtle hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setMobileOpen(false)}
              title={!isMobile && collapsed ? label : undefined}
              className={cn(
                'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition',
                !isMobile && collapsed && 'justify-center px-2',
                active
                  ? 'bg-ink text-white'
                  : 'text-neutral-600 hover:bg-subtle hover:text-ink',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {(isMobile || !collapsed) && <span className="truncate">{label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-3">
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          title={!isMobile && collapsed ? 'Logout' : undefined}
          className={cn(
            'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 transition hover:bg-red-50 hover:text-red-700 disabled:opacity-50',
            !isMobile && collapsed && 'justify-center px-2',
          )}
        >
          {loggingOut ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          ) : (
            <LogOut className="h-4 w-4 shrink-0" />
          )}
          {(isMobile || !collapsed) && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-bg">
      <aside
        className={cn(
          'hidden shrink-0 transition-[width] duration-150 lg:sticky lg:top-0 lg:block lg:h-screen',
          collapsed ? 'w-[72px]' : 'w-[252px]',
        )}
      >
        {renderSidebar(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/45" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-[264px] max-w-[85vw]">{renderSidebar(true)}</div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-15 items-center justify-between gap-4 border-b border-border bg-surface/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="rounded-lg border border-border p-1.5 text-ink hover:bg-subtle lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden rounded-lg border border-border p-1.5 text-neutral-600 hover:bg-subtle hover:text-ink lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <span className="hidden items-center gap-1.5 rounded-full border border-border bg-subtle px-2.5 py-0.5 font-mono text-[11px] text-neutral-700 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              MongoDB · {databaseName}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden text-right leading-tight sm:block">
              <p className="text-sm font-medium text-ink">{admin.name}</p>
              <p className="text-[11px] text-muted">{admin.email}</p>
            </div>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">
              {getInitials(admin.name)}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

