'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Package, Pencil, Plus, Search, Trash2 } from 'lucide-react';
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
  PaginationBar,
  Select,
  StatusBadge,
  TableSkeleton,
  Textarea,
} from '@/components/ui/primitives';
import { formatCurrency, slugify } from '@/lib/utils/format';

interface CategoryOption {
  id: string;
  name: string;
}

interface ProductItem {
  id: string;
  name: string;
  slug: string;
  brand: string;
  sku: string;
  description: string;
  images: string[];
  categoryId: string;
  categoryName: string;
  price: number;
  discountPrice: number | null;
  stock: number;
  sizes: string[];
  colors: string[];
  productUrl: string;
  status: 'active' | 'inactive' | 'draft' | 'archived';
}

const EMPTY_FORM = {
  name: '',
  slug: '',
  brand: '',
  sku: '',
  category: '',
  description: '',
  images: [] as string[],
  price: '',
  discountPrice: '',
  stock: '10',
  sizesText: '',
  colorsText: '',
  productUrl: '',
  status: 'active' as ProductItem['status'],
};

export default function ProductsPage() {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProductItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const res = await fetch('/api/categories', { credentials: 'same-origin', cache: 'no-store' });
      if (res.ok) {
        const j = (await res.json()) as { categories: CategoryOption[] };
        setCategories(j.categories ?? []);
      }
    } catch {
      // non-fatal
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '12' });
      if (search.trim()) qs.set('search', search.trim());
      if (categoryFilter) qs.set('category', categoryFilter);
      if (statusFilter) qs.set('status', statusFilter);

      const res = await fetch(`/api/products?${qs.toString()}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as {
        products?: ProductItem[];
        pagination?: { total: number; totalPages: number };
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error || 'Failed to load products.');
        return;
      }
      setProducts(data.products ?? []);
      setPagination({
        total: data.pagination?.total ?? 0,
        totalPages: data.pagination?.totalPages ?? 1,
      });
    } catch {
      toast.error('Network error while loading products.');
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadCategories();
    }, 0);
    return () => clearTimeout(t);
  }, [loadCategories]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadProducts();
    }, 150);
    return () => clearTimeout(t);
  }, [loadProducts]);

  function openCreate() {
    setEditing(null);
    setFieldErrors({});
    setForm({ ...EMPTY_FORM, category: categories[0]?.id ?? '' });
    setModalOpen(true);
  }

  function openEdit(p: ProductItem) {
    setEditing(p);
    setFieldErrors({});
    setForm({
      name: p.name,
      slug: p.slug,
      brand: p.brand,
      sku: p.sku,
      category: p.categoryId,
      description: p.description,
      images: p.images,
      price: String(p.price),
      discountPrice: p.discountPrice !== null ? String(p.discountPrice) : '',
      stock: String(p.stock),
      sizesText: p.sizes.join(', '),
      colorsText: p.colors.join(', '),
      productUrl: p.productUrl,
      status: p.status,
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        slug: slugify(form.slug || form.name),
        brand: form.brand,
        sku: form.sku,
        category: form.category,
        description: form.description,
        images: form.images,
        price: Number(form.price),
        discountPrice: form.discountPrice.trim() === '' ? null : Number(form.discountPrice),
        stock: Number(form.stock),
        sizes: form.sizesText.split(',').map((s) => s.trim()).filter(Boolean),
        colors: form.colorsText.split(',').map((c) => c.trim()).filter(Boolean),
        productUrl: form.productUrl,
        status: form.status,
      };
      const res = await fetch(
        editing ? `/api/products/${editing.id}` : '/api/products',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(payload),
        },
      );
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: Record<string, string[]>;
      };
      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        toast.error(data.error || 'Could not save product.');
        return;
      }
      toast.success(editing ? 'Product updated.' : 'Product created.');
      setModalOpen(false);
      await loadProducts();
    } catch {
      toast.error('Network error while saving product.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/products/${deleteTarget.id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        toast.error('Could not delete product.');
        return;
      }
      toast.success('Product deleted and removed from lookbooks/pins.');
      setDeleteTarget(null);
      await loadProducts();
    } catch {
      toast.error('Network error while deleting product.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Management"
        description="Add fashion items with brand, SKU, sizes, colors, images, and stock for Lookbooks."
        actions={
          <Button onClick={openCreate} disabled={categories.length === 0}>
            <Plus className="h-4 w-4" /> Add Product
          </Button>
        }
      />

      {categories.length === 0 && !loading && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-sm">
          <span>Create a category before adding products.</span>
          <Link href="/admin/categories" className="font-semibold underline">
            Go to Categories
          </Link>
        </div>
      )}

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_200px_160px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              placeholder="Search name, brand, or SKU…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
          <Select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : products.length === 0 ? (
          <EmptyState
            icon={<Package className="h-5 w-5" />}
            title="No products found"
            description="Add your catalog items to assign them to Lookbooks, pins, and bundle offers."
            action={
              categories.length > 0 && (
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" /> Add Product
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-border bg-bg text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Product</th>
                    <th className="px-5 py-3 font-semibold">Brand</th>
                    <th className="px-5 py-3 font-semibold">Category</th>
                    <th className="px-5 py-3 font-semibold">SKU</th>
                    <th className="px-5 py-3 font-semibold">Price</th>
                    <th className="px-5 py-3 font-semibold">Stock</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-bg/70">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-subtle">
                            {p.images[0] ? (
                              <Image src={p.images[0]} alt={p.name} fill sizes="44px" className="object-cover" />
                            ) : (
                              <Package className="h-4 w-4 text-muted" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-ink">{p.name}</p>
                            {p.sizes.length > 0 && (
                              <p className="truncate text-[11px] text-muted">
                                Sizes: {p.sizes.slice(0, 5).join(', ')}
                                {p.sizes.length > 5 ? '…' : ''}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-xs font-medium uppercase tracking-wide text-neutral-700">
                        {p.brand || '—'}
                      </td>
                      <td className="px-5 py-3 text-muted">{p.categoryName}</td>
                      <td className="px-5 py-3 font-mono text-xs text-ink">{p.sku}</td>
                      <td className="px-5 py-3 tabular-nums">
                        {p.discountPrice !== null ? (
                          <div>
                            <span className="font-semibold text-ink">
                              {formatCurrency(p.discountPrice)}
                            </span>
                            <span className="ml-1.5 text-xs text-muted line-through">
                              {formatCurrency(p.price)}
                            </span>
                          </div>
                        ) : (
                          <span className="font-semibold text-ink">{formatCurrency(p.price)}</span>
                        )}
                      </td>
                      <td className="px-5 py-3 tabular-nums">
                        <span className={p.stock <= 5 ? 'font-semibold text-amber-700' : 'text-ink'}>
                          {p.stock}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge active={p.status === 'active'} label={p.status} />
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(p)} aria-label="Edit">
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteTarget(p)}
                            aria-label="Delete"
                            className="text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Product' : 'Add Product'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Product Name" htmlFor="pName" required error={fieldErrors.name?.[0]}>
              <Input
                id="pName"
                required
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setForm((p) => ({ ...p, name, slug: editing ? p.slug : slugify(name) }));
                }}
                placeholder="Samba OG Shoes"
              />
            </Field>
            <Field label="Brand" htmlFor="pBrand">
              <Input
                id="pBrand"
                value={form.brand}
                onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))}
                placeholder="ADIDAS ORIGINALS"
              />
            </Field>
            <Field label="SKU" htmlFor="pSku" required error={fieldErrors.sku?.[0]}>
              <Input
                id="pSku"
                required
                value={form.sku}
                onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value.toUpperCase() }))}
                placeholder="RW-SAMBA-01"
              />
            </Field>
            <Field label="Category" htmlFor="pCat" required error={fieldErrors.category?.[0]}>
              <Select
                id="pCat"
                required
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              >
                <option value="" disabled>Select category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Slug" htmlFor="pSlug" hint="Auto-formatted lowercase-with-hyphens.">
              <Input
                id="pSlug"
                value={form.slug}
                onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                onBlur={() => setForm((p) => ({ ...p, slug: slugify(p.slug || p.name) }))}
              />
            </Field>
            <Field label="Status" htmlFor="pStatus">
              <Select
                id="pStatus"
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as ProductItem['status'] }))}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Price ($)" htmlFor="pPrice" required error={fieldErrors.price?.[0]}>
              <Input
                id="pPrice"
                type="number"
                min="0"
                step="0.01"
                required
                value={form.price}
                onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
              />
            </Field>
            <Field label="Sale Price ($)" htmlFor="pSale" error={fieldErrors.discountPrice?.[0]}>
              <Input
                id="pSale"
                type="number"
                min="0"
                step="0.01"
                value={form.discountPrice}
                onChange={(e) => setForm((p) => ({ ...p, discountPrice: e.target.value }))}
                placeholder="Optional"
              />
            </Field>
            <Field label="Stock Qty" htmlFor="pStock" required>
              <Input
                id="pStock"
                type="number"
                min="0"
                step="1"
                required
                value={form.stock}
                onChange={(e) => setForm((p) => ({ ...p, stock: e.target.value }))}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Sizes (comma-separated)" htmlFor="pSizes" hint="e.g. XS, S, M, L, XL or US 8, US 9">
              <Input
                id="pSizes"
                value={form.sizesText}
                onChange={(e) => setForm((p) => ({ ...p, sizesText: e.target.value }))}
                placeholder="S, M, L, XL"
              />
            </Field>
            <Field label="Colors (comma-separated)" htmlFor="pColors" hint="e.g. Black, Cream, Navy">
              <Input
                id="pColors"
                value={form.colorsText}
                onChange={(e) => setForm((p) => ({ ...p, colorsText: e.target.value }))}
                placeholder="Black, White"
              />
            </Field>
          </div>

          <Field label="Product Link (optional)" htmlFor="pUrl">
            <Input
              id="pUrl"
              value={form.productUrl}
              onChange={(e) => setForm((p) => ({ ...p, productUrl: e.target.value }))}
              placeholder="https://..."
            />
          </Field>

          <Field label="Description" htmlFor="pDesc">
            <Textarea
              id="pDesc"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </Field>

          <Field label="Product Images">
            <ImageUploader
              values={form.images}
              onChange={(images) => setForm((p) => ({ ...p, images }))}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save changes' : 'Create product'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete product?"
        description={`Remove "${deleteTarget?.name ?? ''}"? It will also be detached from Lookbooks and pins.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

