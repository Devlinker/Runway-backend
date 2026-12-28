import { Types } from 'mongoose';
import { type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { connectDB, isValidObjectId } from '@/lib/db/mongoose';
import { BundleOffer, Lookbook, LookbookPin, Product } from '@/lib/models';
import {
  handleApiError,
  jsonError,
  jsonOk,
  readJsonBody,
  validationError,
} from '@/lib/utils/api';
import { slugify } from '@/lib/utils/format';
import { lookbookSchema } from '@/lib/validation/schemas';

export async function GET(
  request: NextRequest,
  context: RouteContext<'/api/lookbooks/[id]'>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return jsonError('Invalid lookbook ID.', 400);

  try {
    await connectDB();

    const [lb, pins, bundle] = await Promise.all([
      Lookbook.findById(id)
        .populate({
          path: 'products.product',
          select: 'name slug brand price discountPrice images sku category status sizes colors',
          populate: { path: 'category', select: 'name slug' },
        })
        .lean(),
      LookbookPin.find({ lookbook: id })
        .populate('product', 'name slug brand price discountPrice images sku category')
        .sort({ pinNumber: 1 })
        .lean(),
      BundleOffer.findOne({ lookbook: id }).lean(),
    ]);

    if (!lb) return jsonError('Lookbook not found.', 404);

    return jsonOk({
      lookbook: {
        id: lb._id.toString(),
        stopNumber: lb.stopNumber,
        slug: lb.slug,
        title: lb.title,
        description: lb.description,
        bannerImage: lb.bannerImage,
        galleryImages: lb.galleryImages ?? [],
        displayOrder: lb.displayOrder,
        isActive: lb.isActive,
        isFeatured: lb.isFeatured,
        products: [...(lb.products ?? [])]
          .sort((a, b) => a.position - b.position)
          .map((item) => {
            const p = item.product as unknown as {
              _id?: Types.ObjectId;
              name?: string;
              slug?: string;
              brand?: string;
              price?: number;
              discountPrice?: number | null;
              images?: string[];
              sku?: string;
              status?: string;
              sizes?: string[];
              colors?: string[];
              category?: { name?: string; slug?: string } | null;
            } | null;
            if (!p || !p._id) return null;
            return {
              position: item.position,
              productId: p._id.toString(),
              name: p.name ?? '',
              slug: p.slug ?? '',
              brand: p.brand ?? '',
              price: p.price ?? 0,
              discountPrice: p.discountPrice ?? null,
              thumbnail: p.images?.[0] ?? '',
              sku: p.sku ?? '',
              sizes: p.sizes ?? [],
              colors: p.colors ?? [],
              status: p.status ?? 'active',
              categoryName: p.category?.name ?? '',
              categorySlug: p.category?.slug ?? '',
            };
          })
          .filter(Boolean),
        pins: pins.map((pin) => {
          const p = pin.product as unknown as {
            _id?: Types.ObjectId;
            name?: string;
            brand?: string;
            price?: number;
            discountPrice?: number | null;
            images?: string[];
            sku?: string;
          } | null;
          return {
            id: pin._id.toString(),
            productId: p?._id?.toString() ?? '',
            productName: p?.name ?? 'Deleted product',
            productBrand: p?.brand ?? '',
            productPrice: p?.discountPrice ?? p?.price ?? 0,
            productThumbnail: p?.images?.[0] ?? '',
            productSku: p?.sku ?? '',
            imageUrl: pin.imageUrl || lb.bannerImage,
            pinNumber: pin.pinNumber,
            xPercent: pin.xPercent,
            yPercent: pin.yPercent,
            label: pin.label,
          };
        }),
        bundle: bundle
          ? {
              id: bundle._id.toString(),
              title: bundle.title,
              productIds: bundle.products.map((p) => p.toString()),
              originalTotal: bundle.originalTotal,
              discountPercentage: bundle.discountPercentage,
              bundlePrice: bundle.bundlePrice,
              isActive: bundle.isActive,
            }
          : null,
        createdAt: lb.createdAt.toISOString(),
        updatedAt: lb.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError('GET /api/lookbooks/[id]', error);
  }
}

export async function PUT(
  request: NextRequest,
  context: RouteContext<'/api/lookbooks/[id]'>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return jsonError('Invalid lookbook ID.', 400);

  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = lookbookSchema.safeParse(bodyResult.data);
  if (!parsed.success) return validationError(parsed.error);

  const data = parsed.data;
  const slug = data.slug || slugify(`look-${data.stopNumber}-${data.title}`);

  try {
    await connectDB();

    const validProducts: Array<{ product: Types.ObjectId; position: number }> = [];
    const seen = new Set<string>();
    for (const item of data.products) {
      if (!isValidObjectId(item.productId) || seen.has(item.productId)) continue;
      const exists = await Product.exists({ _id: item.productId });
      if (exists) {
        seen.add(item.productId);
        validProducts.push({
          product: new Types.ObjectId(item.productId),
          position: item.position,
        });
      }
    }
    validProducts.sort((a, b) => a.position - b.position);
    const normalizedProducts = validProducts.map((p, idx) => ({
      product: p.product,
      position: idx + 1,
    }));

    if (data.isFeatured) {
      await Lookbook.updateMany(
        { _id: { $ne: id }, isFeatured: true },
        { $set: { isFeatured: false } },
      );
    }

    const updated = await Lookbook.findByIdAndUpdate(
      id,
      {
        $set: {
          stopNumber: data.stopNumber,
          slug,
          title: data.title,
          description: data.description,
          bannerImage: data.bannerImage,
          galleryImages: data.galleryImages,
          displayOrder: data.displayOrder,
          isActive: data.isActive,
          isFeatured: data.isFeatured,
          products: normalizedProducts,
        },
      },
      { new: true, runValidators: true },
    ).lean();

    if (!updated) return jsonError('Lookbook not found.', 404);

    return jsonOk({
      lookbook: {
        id: updated._id.toString(),
        stopNumber: updated.stopNumber,
        slug: updated.slug,
        title: updated.title,
        description: updated.description,
        bannerImage: updated.bannerImage,
        galleryImages: updated.galleryImages,
        displayOrder: updated.displayOrder,
        isActive: updated.isActive,
        isFeatured: updated.isFeatured,
        productCount: updated.products.length,
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError(
      'PUT /api/lookbooks/[id]',
      error,
      'A Lookbook with this slug already exists.',
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext<'/api/lookbooks/[id]'>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return jsonError('Invalid lookbook ID.', 400);

  try {
    await connectDB();
    const deleted = await Lookbook.findByIdAndDelete(id).lean();
    if (!deleted) return jsonError('Lookbook not found.', 404);

    await Promise.all([
      LookbookPin.deleteMany({ lookbook: id }),
      BundleOffer.deleteMany({ lookbook: id }),
    ]);

    return jsonOk({ ok: true, id });
  } catch (error) {
    return handleApiError('DELETE /api/lookbooks/[id]', error);
  }
}

