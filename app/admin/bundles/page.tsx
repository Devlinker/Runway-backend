'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
} from '@/components/ui/primitives';
import { formatCurrency } from '@/lib/utils/format';

interface BundleRecord {
  id: string;
  title: string;
  lookbookId: string;
  lookbookStop: string;
  lookbookTitle: string;
  products: Array<{ id: string; name: string; brand: string; price: number; sku: string }>;
  originalTotal: number;
  discountPercentage: number;
  bundlePrice: number;
  isActive: boolean;
}

interface LookbookOption {
  id: string;
  stopNumber: string;
  title: string;
  products: Array<{ productId: string }>;
}

interface ProductOption {
  id: string;
  name: string;
  brand: string;
  price: number;
  discountPrice: number | null;
}

export default function BundlesPage() {
  const [bundles, setBundles] = useState<BundleRecord[]>([]);
  const [lookbooks, setLookbooks] = useState<LookbookOption[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BundleRecord | null>(null);
  const [title, setTitle] = useState('Complete the Look');
  const [lookbookId, setLookbookId] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [discountPercentage, setDiscountPercentage] = useState('10');
  const [customPrice, setCustomPrice] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BundleRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, lRes, pRes] = await Promise.all([
        fetch('/api/bundles', { credentials: 'same-origin', cache: 'no-store' }),
        fetch('/api/lookbooks', { credentials: 'same-origin', cache: 'no-store' }),
        fetch('/api/products?limit=100', { credentials: 'same-origin', cache: 'no-store' }),
      ]);
      const bJson = (await bRes.json().catch(() => ({}))) as { bundles?: BundleRecord[] };
      const lJson = (await lRes.json().catch(() => ({}))) as { lookbooks?: LookbookOption[] };
      const pJson = (await pRes.json().catch(() => ({}))) as { products?: ProductOption[] };
      setBundles(bJson.bundles ?? []);
      setLookbooks(lJson.lookbooks ?? []);
      setProducts(pJson.products ?? []);
    } catch {
      toast.error('Network error while loading bundle offers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(t);
  }, [loadAll]);

  const computedOriginal = useMemo(() => {
    return products
      .filter((p) => selectedProductIds.includes(p.id))
      .reduce((sum, p) => sum + (p.discountPrice ?? p.price), 0);
  }, [products, selectedProductIds]);

  const computedDiscounted = useMemo(() => {
    const pct = Math.min(100, Math.max(0, Number(discountPercentage) || 0));
    return Math.round(computedOriginal * (1 - pct / 100) * 100) / 100;
  }, [computedOriginal, discountPercentage]);

  function openCreate() {
    setEditing(null);
    const firstLb = lookbooks[0];
    setTitle('Complete the Look');
    setLookbookId(firstLb?.id ?? '');
    setSelectedProductIds(firstLb ? firstLb.products.map((p) => p.productId) : []);
    setDiscountPercentage('10');
    setCustomPrice('');
    setIsActive(true);
    setModalOpen(true);
  }

  function openEdit(b: BundleRecord) {
    setEditing(b);
    setTitle(b.title);
    setLookbookId(b.lookbookId);
    setSelectedProductIds(b.products.map((p) => p.id));
    setDiscountPercentage(String(b.discountPercentage));
    setCustomPrice(String(b.bundlePrice));
    setIsActive(b.isActive);
    setModalOpen(true);
  }

  function toggleProduct(id: string) {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (selectedProductIds.length < 2) {
      toast.error('Select at least 2 products for a bundle offer.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/bundles/${editing.id}` : '/api/bundles',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            title,
            lookbookId,
            productIds: selectedProductIds,
            discountPercentage: Number(discountPercentage) || 0,
            bundlePrice: customPrice.trim() === '' ? null : Number(customPrice),
            isActive,
          }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error || 'Could not save bundle offer.');
        return;
      }
      toast.success(editing ? 'Bundle offer updated.' : 'Bundle offer created.');
      setModalOpen(false);
      await loadAll();
    } catch {
      toast.error('Network error while saving bundle.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/bundles/${deleteTarget.id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        toast.error('Could not delete bundle.');
        return;
      }
      toast.success('Bundle deleted.');
      setDeleteTarget(null);
      await loadAll();
    } catch {
      toast.error('Network error.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bundle Offers"
        description="Configure Complete the Look bundles with automatic original total and discount pricing."
        actions={
          <Button onClick={openCreate} disabled={lookbooks.length === 0 || products.length < 2}>
            <Plus className="h-4 w-4" /> New Bundle Offer
          </Button>
        }
      />

      {loading ? (
        <div className="h-64 animate-pulse rounded-xl border border-border bg-surface" />
      ) : bundles.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Layers className="h-5 w-5" />}
            title="No bundle offers yet"
            description="Create a bundle offer to automatically discount complete outfits on your storefront."
            action={
              lookbooks.length > 0 && products.length >= 2 && (
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" /> New Bundle Offer
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {bundles.map((b) => (
            <Card key={b.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Look {b.lookbookStop} · {b.lookbookTitle}
                  </p>
                  <h2 className="mt-0.5 text-base font-semibold text-ink">{b.title}</h2>
                </div>
                <StatusBadge active={b.isActive} />
              </div>

              <ul className="my-4 divide-y divide-border rounded-lg border border-border text-xs">
                {b.products.map((p) => (
                  <li key={p.id} className="flex items-center justify-between px-3 py-2">
                    <span className="truncate font-medium text-ink">
                      {p.name}{' '}
                      <span className="font-normal text-muted">({p.brand || p.sku})</span>
                    </span>
                    <span className="tabular-nums text-muted">{formatCurrency(p.price)}</span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-bg px-3.5 py-2.5 text-sm">
                <div className="space-y-0.5 tabular-nums">
                  <p className="text-xs text-muted">
                    Original: <span className="line-through">{formatCurrency(b.originalTotal)}</span> ·{' '}
                    {b.discountPercentage}% off
                  </p>
                  <p className="text-base font-semibold text-ink">
                    Bundle Price: {formatCurrency(b.bundlePrice)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button variant="secondary" size="sm" onClick={() => openEdit(b)}>
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteTarget(b)}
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
        title={editing ? 'Edit Bundle Offer' : 'Create Bundle Offer'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Lookbook" htmlFor="bLook" required>
              <Select
                id="bLook"
                required
                value={lookbookId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setLookbookId(nextId);
                  if (!editing) {
                    const lb = lookbooks.find((l) => l.id === nextId);
                    if (lb) setSelectedProductIds(lb.products.map((p) => p.productId));
                  }
                }}
              >
                {lookbooks.map((lb) => (
                  <option key={lb.id} value={lb.id}>
                    Look {lb.stopNumber} · {lb.title}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Bundle Title" htmlFor="bTitle" required>
              <Input id="bTitle" required value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
          </div>

          <Field
            label={`Select Products (${selectedProductIds.length} selected)`}
            hint="At least 2 products are required."
          >
            <div className="max-h-56 divide-y divide-border overflow-y-auto rounded-lg border border-border">
              {products.map((p) => {
                const checked = selectedProductIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className="flex cursor-pointer items-center justify-between px-3 py-2.5 text-sm hover:bg-bg"
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleProduct(p.id)}
                        className="h-4 w-4 accent-black"
                      />
                      <span className="font-medium text-ink">{p.name}</span>
                      <span className="text-xs text-muted">{p.brand}</span>
                    </span>
                    <span className="tabular-nums text-xs text-muted">
                      {formatCurrency(p.discountPrice ?? p.price)}
                    </span>
                  </label>
                );
              })}
            </div>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Discount Percentage (%)" htmlFor="bDisc" required>
              <Input
                id="bDisc"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={discountPercentage}
                onChange={(e) => {
                  setDiscountPercentage(e.target.value);
                  setCustomPrice('');
                }}
              />
            </Field>
            <Field
              label="Override Bundle Price ($)"
              htmlFor="bPrice"
              hint={`Leave blank to auto-use ${formatCurrency(computedDiscounted)}`}
            >
              <Input
                id="bPrice"
                type="number"
                min="0"
                step="0.01"
                value={customPrice}
                onChange={(e) => setCustomPrice(e.target.value)}
                placeholder={String(computedDiscounted)}
              />
            </Field>
          </div>

          <div className="rounded-lg border border-border bg-bg p-3.5 text-sm tabular-nums">
            <div className="flex justify-between text-muted">
              <span>Original Total</span>
              <span>{formatCurrency(computedOriginal)}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Discount ({Number(discountPercentage) || 0}%)</span>
              <span>-{formatCurrency(computedOriginal - computedDiscounted)}</span>
            </div>
            <div className="mt-1 flex justify-between border-t border-border pt-1.5 font-semibold text-ink">
              <span>Final Bundle Price</span>
              <span>
                {formatCurrency(
                  customPrice.trim() !== '' ? Number(customPrice) : computedDiscounted,
                )}
              </span>
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-black"
            />
            Enable this bundle offer on the storefront
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Bundle' : 'Create Bundle'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete bundle offer?"
        description={`Remove "${deleteTarget?.title ?? ''}" from Look ${deleteTarget?.lookbookStop ?? ''}?`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

