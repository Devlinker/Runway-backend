'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Copy, Image as ImageIcon, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { ImageUploader } from '@/components/ui/image-uploader';
import {
  Card,
  EmptyState,
  PageHeader,
  StatusBadge,
} from '@/components/ui/primitives';

interface BannerAsset {
  url: string;
  source: 'uploaded' | 'external';
  size: number | null;
  uploadedAt: string | null;
  usedIn: Array<{ id: string; stopNumber: string; title: string; role: 'banner' | 'gallery' }>;
}

interface LookbookRow {
  id: string;
  stopNumber: string;
  title: string;
  bannerImage: string;
  galleryCount: number;
  isActive: boolean;
  isFeatured: boolean;
}

export default function BannersPage() {
  const [assets, setAssets] = useState<BannerAsset[]>([]);
  const [lookbooks, setLookbooks] = useState<LookbookRow[]>([]);
  const [freshUpload, setFreshUpload] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/banners', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as {
        assets?: BannerAsset[];
        lookbooks?: LookbookRow[];
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error || 'Failed to load model banners.');
        return;
      }
      setAssets(data.assets ?? []);
      setLookbooks(data.lookbooks ?? []);
    } catch {
      toast.error('Network error while loading banners.');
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

  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Image URL copied.');
    } catch {
      toast.error('Could not copy URL.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Banner / Model Management"
        description="Upload model photography and inspect every active center banner used across your Lookbooks."
      />

      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2">
          <Upload className="h-4 w-4 text-ink" />
          <h2 className="text-sm font-semibold text-ink">Upload New Model Image</h2>
        </div>
        <ImageUploader
          values={freshUpload}
          onChange={(urls) => {
            setFreshUpload(urls);
            if (urls.length > 0) void load();
          }}
        />
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold text-ink">Active Lookbook Center Banners</h2>
          <p className="text-xs text-muted">Click any lookbook to replace its banner or edit pins</p>
        </div>
        {loading ? (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-64 animate-pulse rounded-xl bg-subtle" />
            ))}
          </div>
        ) : lookbooks.length === 0 ? (
          <EmptyState
            icon={<ImageIcon className="h-5 w-5" />}
            title="No lookbook banners yet"
            description="Create a Lookbook to assign your first center model image."
          />
        ) : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {lookbooks.map((lb) => (
              <Link
                key={lb.id}
                href={`/admin/lookbooks/${lb.id}`}
                className="overflow-hidden rounded-xl border border-border bg-bg transition hover:border-ink"
              >
                <div className="relative aspect-[3/4] w-full bg-subtle">
                  <Image
                    src={lb.bannerImage}
                    alt={lb.title}
                    fill
                    sizes="320px"
                    className="object-cover object-top"
                  />
                  <span className="absolute left-2.5 top-2.5 rounded bg-black/80 px-2 py-0.5 font-mono text-[10px] text-white">
                    LOOK {lb.stopNumber}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{lb.title}</p>
                    <p className="text-[11px] text-muted">+{lb.galleryCount} gallery images</p>
                  </div>
                  <StatusBadge active={lb.isActive} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold text-ink">All Media Assets ({assets.length})</h2>
          <p className="text-xs text-muted">Uploaded files and referenced lookbook model URLs</p>
        </div>
        {assets.length === 0 ? (
          <EmptyState
            icon={<ImageIcon className="h-5 w-5" />}
            title="No media assets yet"
            description="Uploaded images appear here immediately."
          />
        ) : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {assets.map((asset) => (
              <div key={asset.url} className="overflow-hidden rounded-xl border border-border bg-surface">
                <div className="relative aspect-square w-full bg-subtle">
                  <Image src={asset.url} alt="Model asset" fill sizes="240px" className="object-cover" />
                </div>
                <div className="space-y-2 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge
                      tone={asset.source === 'uploaded' ? 'success' : 'neutral'}
                      label={asset.source === 'uploaded' ? 'Uploaded' : 'Linked URL'}
                    />
                    <button
                      type="button"
                      onClick={() => void copyUrl(asset.url)}
                      className="inline-flex cursor-pointer items-center gap-1 font-medium text-ink hover:underline"
                    >
                      <Copy className="h-3 w-3" /> Copy
                    </button>
                  </div>
                  <p className="truncate font-mono text-[10px] text-muted">{asset.url}</p>
                  <p className="text-[11px] text-muted">
                    {asset.usedIn.length === 0
                      ? 'Unused upload'
                      : `Used in ${asset.usedIn.map((u) => `Look ${u.stopNumber}`).join(', ')}`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

