'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Layers,
  MapPin,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Button,
  Card,
  ConfirmDialog,
  Field,
  Input,
  PageHeader,
  Select,
  StatusBadge,
} from '@/components/ui/primitives';
import { formatCurrency } from '@/lib/utils/format';

interface AssignedProduct {
  position: number;
  productId: string;
  name: string;
  slug: string;
  brand: string;
  price: number;
  discountPrice: number | null;
  thumbnail: string;
  sku: string;
}

interface PinRecord {
  id: string;
  productId: string;
  productName: string;
  productBrand: string;
  productPrice: number;
  productThumbnail: string;
  productSku: string;
  imageUrl: string;
  pinNumber: number;
  xPercent: number;
  yPercent: number;
  label: string;
}

interface LookbookDetail {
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
  products: AssignedProduct[];
  pins: PinRecord[];
  bundle: {
    id: string;
    title: string;
    originalTotal: number;
    discountPercentage: number;
    bundlePrice: number;
    isActive: boolean;
  } | null;
}

interface ProductOption {
  id: string;
  name: string;
  brand: string;
  sku: string;
  price: number;
  discountPrice: number | null;
  images: string[];
}

export default function LookbookStudioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const [lookbook, setLookbook] = useState<LookbookDetail | null>(null);
  const [catalogProducts, setCatalogProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState('');

  // Right-side Lookbook Product List state
  const [assigned, setAssigned] = useState<AssignedProduct[]>([]);
  const [productToAdd, setProductToAdd] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  // Interactive Pin placement / editing state
  const [editingPinId, setEditingPinId] = useState<string | null>(null);
  const [pinDraft, setPinDraft] = useState<{
    productId: string;
    pinNumber: string;
    xPercent: number;
    yPercent: number;
    label: string;
  } | null>(null);
  const [savingPin, setSavingPin] = useState(false);
  const [deletePinTarget, setDeletePinTarget] = useState<PinRecord | null>(null);
  const [deletingPin, setDeletingPin] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [lbRes, prodRes] = await Promise.all([
        fetch(`/api/lookbooks/${id}`, { credentials: 'same-origin', cache: 'no-store' }),
        fetch('/api/products?limit=100', { credentials: 'same-origin', cache: 'no-store' }),
      ]);
      const lbJson = (await lbRes.json().catch(() => ({}))) as {
        lookbook?: LookbookDetail;
        error?: string;
      };
      const prodJson = (await prodRes.json().catch(() => ({}))) as {
        products?: ProductOption[];
      };
      if (!lbRes.ok || !lbJson.lookbook) {
        toast.error(lbJson.error || 'Lookbook not found.');
        return;
      }
      setLookbook(lbJson.lookbook);
      setAssigned(lbJson.lookbook.products);
      setActiveImage((curr) => curr || lbJson.lookbook!.bannerImage);
      const list = prodJson.products ?? [];
      setCatalogProducts(list);
      setProductToAdd((curr) => curr || list[0]?.id || '');
    } catch {
      toast.error('Network error while loading Lookbook studio.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(t);
  }, [loadAll]);

  function handleImageClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!canvasRef.current || !lookbook) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    const xPercent = Number(x.toFixed(2));
    const yPercent = Number(y.toFixed(2));

    if (editingPinId && pinDraft) {
      setPinDraft({ ...pinDraft, xPercent, yPercent });
      toast.info(`Updated pin coordinates to (${xPercent}%, ${yPercent}%). Click Save Pin.`);
      return;
    }

    const nextNumber =
      lookbook.pins.length > 0
        ? Math.max(...lookbook.pins.map((p) => p.pinNumber)) + 1
        : 1;
    const defaultProd =
      assigned[0]?.productId ?? catalogProducts[0]?.id ?? '';

    setEditingPinId(null);
    setPinDraft({
      productId: defaultProd,
      pinNumber: String(nextNumber),
      xPercent,
      yPercent,
      label: '',
    });
  }

  function startEditPin(pin: PinRecord) {
    setActiveImage(pin.imageUrl || lookbook?.bannerImage || '');
    setEditingPinId(pin.id);
    setPinDraft({
      productId: pin.productId,
      pinNumber: String(pin.pinNumber),
      xPercent: pin.xPercent,
      yPercent: pin.yPercent,
      label: pin.label,
    });
  }

  async function handleSavePin() {
    if (!pinDraft || !lookbook) return;
    if (!pinDraft.productId) {
      toast.error('Please select a product for this pin.');
      return;
    }
    setSavingPin(true);
    try {
      const url = editingPinId
        ? `/api/lookbooks/${lookbook.id}/pins/${editingPinId}`
        : `/api/lookbooks/${lookbook.id}/pins`;
      const method = editingPinId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          productId: pinDraft.productId,
          imageUrl: activeImage || lookbook.bannerImage,
          pinNumber: Number(pinDraft.pinNumber) || 1,
          xPercent: pinDraft.xPercent,
          yPercent: pinDraft.yPercent,
          label: pinDraft.label,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(data.error || 'Could not save pin.');
        return;
      }
      toast.success(editingPinId ? 'Pin updated.' : 'Pin placed on image.');
      setPinDraft(null);
      setEditingPinId(null);
      await loadAll();
    } catch {
      toast.error('Network error while saving pin.');
    } finally {
      setSavingPin(false);
    }
  }

  async function handleDeletePin() {
    if (!deletePinTarget || !lookbook) return;
    setDeletingPin(true);
    try {
      const res = await fetch(
        `/api/lookbooks/${lookbook.id}/pins/${deletePinTarget.id}`,
        { method: 'DELETE', credentials: 'same-origin' },
      );
      if (!res.ok) {
        toast.error('Could not delete pin.');
        return;
      }
      toast.success('Pin deleted.');
      if (editingPinId === deletePinTarget.id) {
        setEditingPinId(null);
        setPinDraft(null);
      }
      setDeletePinTarget(null);
      await loadAll();
    } catch {
      toast.error('Network error.');
    } finally {
      setDeletingPin(false);
    }
  }

  function addProductToList() {
    if (!productToAdd) return;
    if (assigned.some((a) => a.productId === productToAdd)) {
      toast.info('That product is already assigned to this Lookbook.');
      return;
    }
    const p = catalogProducts.find((c) => c.id === productToAdd);
    if (!p) return;
    setAssigned((prev) => [
      ...prev,
      {
        position: prev.length + 1,
        productId: p.id,
        name: p.name,
        slug: '',
        brand: p.brand,
        price: p.price,
        discountPrice: p.discountPrice,
        thumbnail: p.images?.[0] ?? '',
        sku: p.sku,
      },
    ]);
  }

  function moveAssigned(index: number, direction: -1 | 1) {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= assigned.length) return;
    const copy = [...assigned];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    setAssigned(copy.map((item, i) => ({ ...item, position: i + 1 })));
  }

  async function saveAssignedProducts() {
    if (!lookbook) return;
    setSavingOrder(true);
    try {
      const res = await fetch(`/api/lookbooks/${lookbook.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          stopNumber: lookbook.stopNumber,
          slug: lookbook.slug,
          title: lookbook.title,
          description: lookbook.description,
          bannerImage: lookbook.bannerImage,
          galleryImages: lookbook.galleryImages,
          displayOrder: lookbook.displayOrder,
          isActive: lookbook.isActive,
          isFeatured: lookbook.isFeatured,
          products: assigned.map((item, idx) => ({
            productId: item.productId,
            position: idx + 1,
          })),
        }),
      });
      if (!res.ok) {
        toast.error('Failed to save product assignment.');
        return;
      }
      toast.success('Lookbook product list saved.');
      await loadAll();
    } catch {
      toast.error('Network error while saving product list.');
    } finally {
      setSavingOrder(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 animate-pulse rounded bg-subtle" />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-[520px] animate-pulse rounded-xl border border-border bg-surface" />
          <div className="h-[520px] animate-pulse rounded-xl border border-border bg-surface" />
        </div>
      </div>
    );
  }

  if (!lookbook) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-muted">Lookbook not found.</p>
        <Link href="/admin/lookbooks" className="mt-4 inline-flex text-sm font-semibold underline">
          Back to Lookbooks
        </Link>
      </Card>
    );
  }

  const allImages = [lookbook.bannerImage, ...lookbook.galleryImages].filter(Boolean);
  const currentPins = lookbook.pins.filter(
    (pin) => (pin.imageUrl || lookbook.bannerImage) === activeImage,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Look ${lookbook.stopNumber} · ${lookbook.title}`}
        description="Click anywhere on the model image to place responsive X/Y% product pins, and manage the right-side product list."
        actions={
          <>
            <StatusBadge active={lookbook.isActive} />
            <Link
              href="/admin/lookbooks"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-ink hover:bg-subtle"
            >
              <ArrowLeft className="h-4 w-4" /> All Lookbooks
            </Link>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
        {/* LEFT: Interactive Click-to-Pin Model Image */}
        <Card className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Interactive Pin Canvas
              </h2>
              <p className="text-xs text-muted">
                {editingPinId
                  ? 'Click anywhere on the photo to reposition the selected pin.'
                  : 'Click anywhere on the photo to drop a new product pin.'}
              </p>
            </div>
            <span className="rounded-full bg-subtle px-2.5 py-0.5 font-mono text-[11px] text-ink">
              {currentPins.length} pins on view
            </span>
          </div>

          {allImages.length > 1 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {allImages.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => {
                    setActiveImage(img);
                    setEditingPinId(null);
                    setPinDraft(null);
                  }}
                  className={`relative h-14 w-12 cursor-pointer overflow-hidden rounded-lg border-2 transition ${
                    activeImage === img ? 'border-ink' : 'border-transparent opacity-65 hover:opacity-100'
                  }`}
                >
                  <Image src={img} alt={`Model view ${i + 1}`} fill sizes="48px" className="object-cover" />
                </button>
              ))}
            </div>
          )}

          <div
            ref={canvasRef}
            onClick={handleImageClick}
            className="relative mx-auto aspect-[3/4] w-full max-w-[460px] cursor-crosshair overflow-hidden rounded-xl border border-border bg-subtle select-none"
          >
            <Image
              src={activeImage || lookbook.bannerImage}
              alt={lookbook.title}
              fill
              sizes="460px"
              className="pointer-events-none object-cover object-top"
            />

            {currentPins.map((pin) => {
              const isSelected = editingPinId === pin.id;
              const x = isSelected && pinDraft ? pinDraft.xPercent : pin.xPercent;
              const y = isSelected && pinDraft ? pinDraft.yPercent : pin.yPercent;
              return (
                <button
                  key={pin.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startEditPin(pin);
                  }}
                  title={`#${pin.pinNumber} ${pin.productName} (${x}%, ${y}%)`}
                  style={{ left: `${x}%`, top: `${y}%` }}
                  className={`absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-2 text-xs font-bold shadow-lg transition ${
                    isSelected
                      ? 'z-20 scale-125 border-white bg-black text-white ring-4 ring-black/25'
                      : 'z-10 border-black bg-white text-black hover:scale-110'
                  }`}
                >
                  {pin.pinNumber}
                </button>
              );
            })}

            {pinDraft && !editingPinId && (
              <span
                style={{ left: `${pinDraft.xPercent}%`, top: `${pinDraft.yPercent}%` }}
                className="pointer-events-none absolute z-20 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-black text-xs font-bold text-white shadow-xl ring-4 ring-black/25"
              >
                {pinDraft.pinNumber || '+'}
              </span>
            )}
          </div>

          {pinDraft && (
            <div className="mt-5 space-y-3 rounded-xl border border-ink/20 bg-bg p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
                  {editingPinId ? 'Edit Product Pin' : 'New Product Pin'}
                </h3>
                <span className="font-mono text-xs text-muted">
                  X: {pinDraft.xPercent}% · Y: {pinDraft.yPercent}%
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <Field label="Linked Product" htmlFor="pinProd" required>
                    <Select
                      id="pinProd"
                      value={pinDraft.productId}
                      onChange={(e) => setPinDraft({ ...pinDraft, productId: e.target.value })}
                    >
                      <option value="">Select product…</option>
                      {catalogProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.brand ? `${p.brand} — ` : ''}
                          {p.name} ({formatCurrency(p.discountPrice ?? p.price)})
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <Field label="Pin #" htmlFor="pinNum" required>
                  <Input
                    id="pinNum"
                    type="number"
                    min="1"
                    value={pinDraft.pinNumber}
                    onChange={(e) => setPinDraft({ ...pinDraft, pinNumber: e.target.value })}
                  />
                </Field>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="X %" htmlFor="pinX">
                  <Input
                    id="pinX"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={pinDraft.xPercent}
                    onChange={(e) =>
                      setPinDraft({ ...pinDraft, xPercent: Number(e.target.value) })
                    }
                  />
                </Field>
                <Field label="Y %" htmlFor="pinY">
                  <Input
                    id="pinY"
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={pinDraft.yPercent}
                    onChange={(e) =>
                      setPinDraft({ ...pinDraft, yPercent: Number(e.target.value) })
                    }
                  />
                </Field>
                <Field label="Tooltip Label" htmlFor="pinLbl">
                  <Input
                    id="pinLbl"
                    value={pinDraft.label}
                    onChange={(e) => setPinDraft({ ...pinDraft, label: e.target.value })}
                    placeholder="Optional"
                  />
                </Field>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setPinDraft(null);
                    setEditingPinId(null);
                  }}
                >
                  Cancel
                </Button>
                <Button size="sm" loading={savingPin} onClick={handleSavePin}>
                  <MapPin className="h-3.5 w-3.5" />
                  {editingPinId ? 'Update Pin' : 'Save Pin'}
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* RIGHT: Pins Table + Assigned Right-Side Product List + Bundle Card */}
        <div className="space-y-6">
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  Right-Side Lookbook Product List
                </h2>
                <p className="text-xs text-muted">
                  Order products shown beside this look (1, 2, 3…)
                </p>
              </div>
              <Button size="sm" loading={savingOrder} onClick={saveAssignedProducts}>
                <Save className="h-3.5 w-3.5" /> Save Order
              </Button>
            </div>

            <div className="mb-4 flex gap-2">
              <Select
                value={productToAdd}
                onChange={(e) => setProductToAdd(e.target.value)}
                className="flex-1"
              >
                <option value="">Choose a product to assign…</option>
                {catalogProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.brand ? `${p.brand} — ` : ''}
                    {p.name} ({formatCurrency(p.discountPrice ?? p.price)})
                  </option>
                ))}
              </Select>
              <Button variant="secondary" onClick={addProductToList}>
                <Plus className="h-4 w-4" /> Add
              </Button>
            </div>

            {assigned.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted">
                No products assigned yet. Add existing products above.
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {assigned.map((item, idx) => (
                  <li key={item.productId} className="flex items-center gap-3 p-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-border bg-subtle">
                      {item.thumbnail && (
                        <Image src={item.thumbnail} alt={item.name} fill sizes="48px" className="object-cover" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-muted">
                        {item.brand || 'RUNWAY'}
                      </p>
                      <p className="truncate text-sm font-medium text-ink">{item.name}</p>
                      <p className="text-xs tabular-nums text-muted">
                        {formatCurrency(item.discountPrice ?? item.price)}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={idx === 0}
                        onClick={() => moveAssigned(idx, -1)}
                        aria-label="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={idx === assigned.length - 1}
                        onClick={() => moveAssigned(idx, 1)}
                        aria-label="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setAssigned((prev) =>
                            prev
                              .filter((a) => a.productId !== item.productId)
                              .map((a, i) => ({ ...a, position: i + 1 })),
                          )
                        }
                        aria-label="Remove product"
                        className="text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-ink">
              Saved Pins ({lookbook.pins.length})
            </h2>
            {lookbook.pins.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted">
                Click the model image on the left to create your first pin.
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {lookbook.pins.map((pin) => (
                  <li key={pin.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-ink text-[11px] font-bold">
                      {pin.pinNumber}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink">{pin.productName}</p>
                      <p className="font-mono text-[11px] text-muted">
                        X {pin.xPercent}% · Y {pin.yPercent}%
                        {pin.label ? ` · ${pin.label}` : ''}
                      </p>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => startEditPin(pin)}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeletePinTarget(pin)}
                      aria-label="Delete pin"
                      className="text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-ink" />
                <h2 className="text-sm font-semibold text-ink">Complete the Look Bundle</h2>
              </div>
              <Link
                href="/admin/bundles"
                className="text-xs font-semibold text-ink underline underline-offset-4"
              >
                Manage Bundles
              </Link>
            </div>
            {lookbook.bundle ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-bg p-3 text-sm">
                <div>
                  <p className="font-medium text-ink">{lookbook.bundle.title}</p>
                  <p className="text-xs text-muted tabular-nums">
                    {formatCurrency(lookbook.bundle.originalTotal)} →{' '}
                    <strong className="text-ink">
                      {formatCurrency(lookbook.bundle.bundlePrice)}
                    </strong>{' '}
                    ({lookbook.bundle.discountPercentage}% off)
                  </p>
                </div>
                <StatusBadge active={lookbook.bundle.isActive} />
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted">
                No bundle offer configured for this Lookbook yet.
              </p>
            )}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deletePinTarget)}
        title="Delete pin?"
        description={`Remove pin #${deletePinTarget?.pinNumber ?? ''} (${deletePinTarget?.productName ?? ''})?`}
        loading={deletingPin}
        onConfirm={handleDeletePin}
        onCancel={() => setDeletePinTarget(null)}
      />
    </div>
  );
}

