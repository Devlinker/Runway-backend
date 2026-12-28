'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowUpRight,
  FolderTree,
  Layers,
  MapPin,
  Package,
  Plus,
  Shirt,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, EmptyState, PageHeader, StatusBadge } from '@/components/ui/primitives';

interface DashboardStats {
  databaseName: string;
  storeName: string;
  storefrontUrl: string;
  totalLooks: number;
  activeLookbooks: number;
  totalProducts: number;
  totalCategories: number;
  totalPins: number;
  activeBundles: number;
  recentLooks: Array<{
    id: string;
    stopNumber: string;
    title: string;
    bannerImage: string;
    isActive: boolean;
    isFeatured: boolean;
    productCount: number;
    pinCount: number;
    displayOrder: number;
  }>;
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard/stats', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!res.ok) {
        toast.error('Failed to load dashboard overview.');
        return;
      }
      setStats((await res.json()) as DashboardStats);
    } catch {
      toast.error('Network error while loading dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const cards = stats
    ? [
        { label: 'Total Looks', value: stats.totalLooks, icon: Shirt, sub: `${stats.totalPins} clickable pins` },
        { label: 'Total Products', value: stats.totalProducts, icon: Package, sub: 'In catalog database' },
        { label: 'Total Categories', value: stats.totalCategories, icon: FolderTree, sub: 'Catalog classifications' },
        { label: 'Active Lookbooks', value: stats.activeLookbooks, icon: Sparkles, sub: `${stats.activeBundles} active bundles` },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={
          stats
            ? `Managing ${stats.storeName} on MongoDB ${stats.databaseName}.`
            : 'Live overview of your Lookbook, catalog, pins, and bundle offers.'
        }
        actions={
          <>
            <Link
              href="/admin/products"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-ink hover:bg-subtle"
            >
              <Plus className="h-4 w-4" /> Add Product
            </Link>
            <Link
              href="/admin/lookbooks"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Manage Lookbooks <ArrowUpRight className="h-4 w-4" />
            </Link>
          </>
        }
      />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-border bg-surface" />
          ))}
        </div>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map(({ label, value, icon: Icon, sub }) => (
            <Card key={label} className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.05em] text-muted">
                    {label}
                  </p>
                  <p className="mt-2.5 text-3xl font-semibold tracking-tight tabular-nums text-ink">
                    {value}
                  </p>
                  <p className="mt-1 text-xs text-muted">{sub}</p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-subtle text-ink">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
            </Card>
          ))}
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">Lookbooks</h2>
              <p className="text-xs text-muted">Click any look to edit images, pins, and products</p>
            </div>
            <Link href="/admin/lookbooks" className="text-xs font-medium text-ink hover:underline">
              View all
            </Link>
          </div>

          {!stats || stats.recentLooks.length === 0 ? (
            <EmptyState
              icon={<Shirt className="h-5 w-5" />}
              title="No lookbooks created yet"
              description="Create your first Lookbook to configure center banners, clickable pins, and product lists."
              action={
                <Link
                  href="/admin/lookbooks"
                  className="inline-flex h-9 items-center rounded-lg bg-ink px-3.5 text-xs font-medium text-white"
                >
                  Create Lookbook
                </Link>
              }
            />
          ) : (
            <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
              {stats.recentLooks.map((lb) => (
                <Link
                  key={lb.id}
                  href={`/admin/lookbooks/${lb.id}`}
                  className="group overflow-hidden rounded-xl border border-border bg-bg transition hover:border-ink"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-subtle">
                    <Image
                      src={lb.bannerImage}
                      alt={lb.title}
                      fill
                      sizes="(max-width: 768px) 50vw, 240px"
                      className="object-cover object-top transition duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="absolute left-2.5 top-2.5 rounded bg-black/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                      LOOK {lb.stopNumber}
                    </span>
                  </div>
                  <div className="space-y-2 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-ink">{lb.title}</p>
                      <StatusBadge active={lb.isActive} />
                    </div>
                    <p className="flex items-center gap-3 text-[11px] text-muted tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Package className="h-3 w-3" /> {lb.productCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {lb.pinCount} pins
                      </span>
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-ink">Quick Workflow</h2>
          <p className="mt-1 text-xs text-muted">
            Manage the entire Try the Look experience from MongoDB
          </p>
          <div className="mt-4 space-y-2.5">
            {[
              { href: '/admin/categories', icon: FolderTree, title: '1. Categories', desc: 'Footwear, Bottoms, Tops, Outerwear' },
              { href: '/admin/products', icon: Package, title: '2. Products', desc: 'Add SKU, brand, sizes, colors, prices & images' },
              { href: '/admin/lookbooks', icon: Shirt, title: '3. Lookbooks & Pins', desc: 'Upload model banner, assign items, click to place pins' },
              { href: '/admin/bundles', icon: Layers, title: '4. Complete the Look Bundles', desc: 'Auto-calculated bundle discounts per lookbook' },
            ].map(({ href, icon: Icon, title, desc }) => (
              <Link
                key={href}
                href={href}
                className="flex items-start gap-3 rounded-lg border border-border p-3 transition hover:border-ink hover:bg-bg"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-subtle text-ink">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">{title}</p>
                  <p className="text-xs text-muted">{desc}</p>
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-5 rounded-lg border border-border bg-bg p-3.5 text-xs">
            <p className="font-semibold text-ink">Live Storefront API</p>
            <code className="mt-1 block break-all font-mono text-[11px] text-muted">
              GET /api/store/lookbook
            </code>
            <p className="mt-1.5 text-muted">
              Connected frontend: <span className="font-mono text-ink">{stats?.storefrontUrl ?? 'http://localhost:3001'}</span>
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}

