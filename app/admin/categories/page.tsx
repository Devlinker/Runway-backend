'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { FolderTree, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ImageUploader } from '@/components/ui/image-uploader';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  LocalTime,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  TableSkeleton,
  Textarea,
} from '@/components/ui/primitives';
import { slugify } from '@/lib/utils/format';

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  status: 'active' | 'inactive';
  productCount: number;
  createdAt: string;
}

const EMPTY_FORM = {
  name: '',
  slug: '',
  description: '',
  image: '',
  status: 'active' as 'active' | 'inactive',
};

export default function CategoriesPage() {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);
      const res = await fetch(`/api/categories?${qs.toString()}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as {
        categories?: CategoryItem[];
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error || 'Failed to load categories.');
        return;
      }
      setCategories(data.categories ?? []);
    } catch {
      toast.error('Network error while loading categories.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadCategories();
    }, 150);
    return () => clearTimeout(t);
  }, [loadCategories]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setModalOpen(true);
  }

  function openEdit(c: CategoryItem) {
    setEditing(c);
    setFieldErrors({});
    setForm({
      name: c.name,
      slug: c.slug,
      description: c.description,
      image: c.image,
      status: c.status,
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});
    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/categories/${editing.id}` : '/api/categories',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            ...form,
            slug: slugify(form.slug || form.name),
          }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        fieldErrors?: Record<string, string[]>;
      };
      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        toast.error(data.error || 'Could not save category.');
        return;
      }
      toast.success(editing ? 'Category updated.' : 'Category created.');
      setModalOpen(false);
      await loadCategories();
    } catch {
      toast.error('Network error while saving category.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/categories/${deleteTarget.id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error || 'Could not delete category.');
        return;
      }
      toast.success('Category deleted.');
      setDeleteTarget(null);
      await loadCategories();
    } catch {
      toast.error('Network error while deleting category.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Category Management"
        description="Organize footwear, bottoms, tops, and outerwear in MongoDB brisk.categories."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Category
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              placeholder="Search categories…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="sm:w-44"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={4} cols={5} />
        ) : categories.length === 0 ? (
          <EmptyState
            icon={<FolderTree className="h-5 w-5" />}
            title="No categories yet"
            description="Create categories such as Footwear, Bottoms, and Tops."
            action={
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" /> Add Category
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-left text-sm">
              <thead className="border-b border-border bg-bg text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-5 py-3 font-semibold">Category</th>
                  <th className="px-5 py-3 font-semibold">Slug</th>
                  <th className="px-5 py-3 font-semibold">Products</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Created</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-bg/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-subtle">
                          {cat.image ? (
                            <Image src={cat.image} alt={cat.name} fill sizes="40px" className="object-cover" />
                          ) : (
                            <FolderTree className="h-4 w-4 text-muted" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">{cat.name}</p>
                          <p className="max-w-xs truncate text-xs text-muted">
                            {cat.description || '—'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-muted">{cat.slug}</td>
                    <td className="px-5 py-3 font-medium tabular-nums text-ink">{cat.productCount}</td>
                    <td className="px-5 py-3">
                      <StatusBadge active={cat.status === 'active'} />
                    </td>
                    <td className="px-5 py-3 text-xs text-muted">
                      <LocalTime iso={cat.createdAt} dateOnly />
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(cat)} aria-label="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(cat)}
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
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Category' : 'Add Category'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category Name" htmlFor="catName" required error={fieldErrors.name?.[0]}>
              <Input
                id="catName"
                required
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setForm((p) => ({
                    ...p,
                    name,
                    slug: editing ? p.slug : slugify(name),
                  }));
                }}
                placeholder="Footwear"
              />
            </Field>
            <Field
              label="Slug"
              htmlFor="catSlug"
              required
              error={fieldErrors.slug?.[0]}
              hint="Auto-formatted as lowercase-with-hyphens."
            >
              <Input
                id="catSlug"
                required
                value={form.slug}
                onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                onBlur={() => setForm((p) => ({ ...p, slug: slugify(p.slug || p.name) }))}
                placeholder="footwear"
              />
            </Field>
          </div>
          <Field label="Description" htmlFor="catDesc">
            <Textarea
              id="catDesc"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </Field>
          <Field label="Status" htmlFor="catStatus">
            <Select
              id="catStatus"
              value={form.status}
              onChange={(e) =>
                setForm((p) => ({ ...p, status: e.target.value as 'active' | 'inactive' }))
              }
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
          <Field label="Category Image">
            <ImageUploader
              multiple={false}
              values={form.image ? [form.image] : []}
              onChange={(urls) => setForm((p) => ({ ...p, image: urls[0] ?? '' }))}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save changes' : 'Create category'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete category?"
        description={`Remove "${deleteTarget?.name ?? ''}"? Categories with linked products cannot be deleted.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

