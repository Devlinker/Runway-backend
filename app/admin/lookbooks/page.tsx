'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  MapPin,
  Package,
  Pencil,
  Plus,
  Shirt,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { ImageUploader } from '@/components/ui/image-uploader';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  StatusBadge,
  Textarea,
} from '@/components/ui/primitives';
import { slugify } from '@/lib/utils/format';

interface LookbookSummary {
  id: string;
  stopNumber: string;
  slug: string;
  title: string;
  description: string;
  bannerImage: string;
  galleryImages: string[];
  displayOrder: number;
  isActive: boolean;
  isFeatured: boolean;
  pinCount: number;
  products: Array<{ productId: string; name: string; thumbnail: string }>;
  bundle: { id: string; isActive: boolean; bundlePrice: number; discountPercentage: number } | null;
}

const EMPTY_FORM = {
  stopNumber: '01',
  title: '',
  slug: '',
  description: '',
  bannerImage: '',
  galleryImages: [] as string[],
  displayOrder: '1',
  isActive: true,
  isFeatured: false,
};

export default function LookbooksPage() {
  const [lookbooks, setLookbooks] = useState<LookbookSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LookbookSummary | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LookbookSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadLookbooks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/lookbooks', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as {
        lookbooks?: LookbookSummary[];
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error || 'Failed to load lookbooks.');
        return;
      }
      setLookbooks(data.lookbooks ?? []);
    } catch {
      toast.error('Network error while loading lookbooks.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadLookbooks();
    }, 0);
    return () => clearTimeout(t);
  }, [loadLookbooks]);

  function openCreate() {
    const nextNum = String(lookbooks.length + 1).padStart(2, '0');
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      stopNumber: nextNum,
      displayOrder: String(lookbooks.length + 1),
    });
    setModalOpen(true);
  }

  function openEdit(lb: LookbookSummary) {
    setEditing(lb);
    setForm({
      stopNumber: lb.stopNumber,
      title: lb.title,
      slug: lb.slug,
      description: lb.description,
      bannerImage: lb.bannerImage,
      galleryImages: lb.galleryImages,
      displayOrder: String(lb.displayOrder),
      isActive: lb.isActive,
      isFeatured: lb.isFeatured,
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form.bannerImage) {
      toast.error('Please upload or add a center banner / model image.');
      return;
    }
    setSaving(true);
    try {
      const existingProducts = editing
        ? editing.products.map((p, idx) => ({ productId: p.productId, position: idx + 1 }))
        : [];
      const res = await fetch(
        editing ? `/api/lookbooks/${editing.id}` : '/api/lookbooks',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            stopNumber: form.stopNumber,
            title: form.title,
            slug: slugify(form.slug || `look-${form.stopNumber}-${form.title}`),
            description: form.description,
            bannerImage: form.bannerImage,
            galleryImages: form.galleryImages,
            displayOrder: Number(form.displayOrder) || 0,
            isActive: form.isActive,
            isFeatured: form.isFeatured,
            products: existingProducts,
          }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error || 'Could not save lookbook.');
        return;
      }
      toast.success(editing ? 'Lookbook updated.' : 'Lookbook created.');
      setModalOpen(false);
      await loadLookbooks();
    } catch {
      toast.error('Network error while saving lookbook.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(lb: LookbookSummary) {
    try {
      const res = await fetch(`/api/lookbooks/${lb.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          stopNumber: lb.stopNumber,
          title: lb.title,
          slug: lb.slug,
          description: lb.description,
          bannerImage: lb.bannerImage,
          galleryImages: lb.galleryImages,
          displayOrder: lb.displayOrder,
          isActive: !lb.isActive,
          isFeatured: lb.isFeatured,
          products: lb.products.map((p, idx) => ({ productId: p.productId, position: idx + 1 })),
        }),
      });
      if (!res.ok) {
        toast.error('Failed to update status.');
        return;
      }
      toast.success(`Lookbook ${!lb.isActive ? 'activated' : 'deactivated'}.`);
      await loadLookbooks();
    } catch {
      toast.error('Network error.');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/lookbooks/${deleteTarget.id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        toast.error('Could not delete lookbook.');
        return;
      }
      toast.success('Lookbook, its pins, and bundle deleted.');
      setDeleteTarget(null);
      await loadLookbooks();
    } catch {
      toast.error('Network error.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lookbook Management"
        description="Create looks, upload center model images, configure interactive pins, and assign products."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> New Lookbook
          </Button>
        }
      />

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-96 animate-pulse rounded-xl border border-border bg-surface" />
          ))}
        </div>
      ) : lookbooks.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Shirt className="h-5 w-5" />}
            title="No Lookbooks yet"
            description="Create your first Lookbook (e.g. Look 01 – The City Edit) to start placing interactive product pins."
            action={
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" /> New Lookbook
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {lookbooks.map((lb) => (
            <Card key={lb.id} className="flex flex-col overflow-hidden">
              <div className="relative aspect-[3/4] w-full overflow-hidden bg-subtle">
                <Image
                  src={lb.bannerImage}
                  alt={lb.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 360px"
                  className="object-cover object-top"
                />
                <div className="absolute left-3 top-3 flex items-center gap-1.5">
                  <span className="rounded bg-black/85 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                    LOOK {lb.stopNumber}
                  </span>
                  {lb.isFeatured && (
                    <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-ink shadow-xs">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-500" /> Featured
                    </span>
                  )}
                </div>
                <span className="absolute right-3 top-3 rounded bg-white/95 px-2 py-0.5 font-mono text-[10px] font-medium text-ink">
                  Order #{lb.displayOrder}
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold text-ink">{lb.title}</h2>
                    <p className="truncate font-mono text-[11px] text-muted">{lb.slug}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleActive(lb)}
                    className="cursor-pointer"
                    title="Toggle Active / Inactive"
                  >
                    <StatusBadge active={lb.isActive} />
                  </button>
                </div>

                {lb.description && (
                  <p className="line-clamp-2 text-xs leading-5 text-muted">{lb.description}</p>
                )}

                <div className="flex items-center gap-4 text-xs text-muted tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Package className="h-3.5 w-3.5" /> {lb.products.length} products
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {lb.pinCount} pins
                  </span>
                </div>

                <div className="mt-auto flex items-center gap-2 border-t border-border pt-3">
                  <Link
                    href={`/admin/lookbooks/${lb.id}`}
                    className="inline-flex h-8.5 flex-1 items-center justify-center gap-1.5 rounded-lg bg-ink px-3 text-xs font-medium text-white hover:bg-neutral-800"
                  >
                    <MapPin className="h-3.5 w-3.5" /> Manage Pins &amp; Products
                  </Link>
                  <Button variant="secondary" size="sm" onClick={() => openEdit(lb)} aria-label="Edit">
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setDeleteTarget(lb)}
                    aria-label="Delete"
                    className="text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Look ${editing.stopNumber}` : 'Create Lookbook'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Look #" htmlFor="lbStop" required>
              <Input
                id="lbStop"
                required
                value={form.stopNumber}
                onChange={(e) => setForm((p) => ({ ...p, stopNumber: e.target.value }))}
                placeholder="01"
              />
            </Field>
            <Field label="Display Order" htmlFor="lbOrder">
              <Input
                id="lbOrder"
                type="number"
                min="0"
                value={form.displayOrder}
                onChange={(e) => setForm((p) => ({ ...p, displayOrder: e.target.value }))}
              />
            </Field>
            <Field label="Slug" htmlFor="lbSlug" hint="Auto-formatted">
              <Input
                id="lbSlug"
                value={form.slug}
                onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                onBlur={() =>
                  setForm((p) => ({
                    ...p,
                    slug: slugify(p.slug || `look-${p.stopNumber}-${p.title}`),
                  }))
                }
                placeholder="casual-outfit"
              />
            </Field>
          </div>

          <Field label="Lookbook Title" htmlFor="lbTitle" required>
            <Input
              id="lbTitle"
              required
              value={form.title}
              onChange={(e) => {
                const title = e.target.value;
                setForm((p) => ({
                  ...p,
                  title,
                  slug: editing ? p.slug : slugify(title),
                }));
              }}
              placeholder="The City Edit"
            />
          </Field>

          <Field label="Description" htmlFor="lbDesc">
            <Textarea
              id="lbDesc"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Styling notes for this editorial look…"
            />
          </Field>

          <Field label="Center Banner / Model Image" required>
            <ImageUploader
              multiple={false}
              values={form.bannerImage ? [form.bannerImage] : []}
              onChange={(urls) => setForm((p) => ({ ...p, bannerImage: urls[0] ?? '' }))}
            />
          </Field>

          <Field label="Additional Model Images (optional)">
            <ImageUploader
              multiple
              values={form.galleryImages}
              onChange={(urls) => setForm((p) => ({ ...p, galleryImages: urls }))}
            />
          </Field>

          <div className="flex flex-wrap gap-6 pt-1 text-sm">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="h-4 w-4 accent-black"
              />
              Active (visible on storefront)
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => setForm((p) => ({ ...p, isFeatured: e.target.checked }))}
                className="h-4 w-4 accent-black"
              />
              Featured Lookbook
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Lookbook' : 'Create Lookbook'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Lookbook?"
        description={`This deletes "${deleteTarget?.title ?? ''}" along with all its interactive product pins and bundle offers.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

