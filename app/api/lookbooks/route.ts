import { Types } from 'mongoose';
import { type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { connectDB, isValidObjectId } from '@/lib/db/mongoose';
import { BundleOffer, Lookbook, LookbookPin, Product } from '@/lib/models';
import { handleApiError, jsonOk, readJsonBody, validationError } from '@/lib/utils/api';
import { slugify } from '@/lib/utils/format';
import { lookbookSchema } from '@/lib/validation/schemas';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    await connectDB();

    const [lookbooks, pinCounts, bundles] = await Promise.all([
      Lookbook.find()
        .populate({
          path: 'products.product',
          select: 'name slug brand price discountPrice images sku category status sizes',
          populate: { path: 'category', select: 'name slug' },
        })
        .sort({ displayOrder: 1, createdAt: 1 })
        .lean(),
      LookbookPin.aggregate<{ _id: string; count: number }>([
        { $group: { _id: '$lookbook', count: { $sum: 1 } } },
      ]),
      BundleOffer.find().select('lookbook isActive bundlePrice discountPercentage').lean(),
    ]);

    const pinMap = new Map<string, number>();
    for (const row of pinCounts) {
      if (row._id) pinMap.set(row._id.toString(), row.count);
    }

    const bundleMap = new Map<string, { id: string; isActive: boolean; bundlePrice: number; discountPercentage: number }>();
    for (const b of bundles) {
      bundleMap.set(b.lookbook.toString(), {
        id: b._id.toString(),
        isActive: b.isActive,
        bundlePrice: b.bundlePrice,
        discountPercentage: b.discountPercentage,
      });
    }

    return jsonOk({
      lookbooks: lookbooks.map((lb) => ({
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
        pinCount: pinMap.get(lb._id.toString()) ?? 0,
        bundle: bundleMap.get(lb._id.toString()) ?? null,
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
              status: p.status ?? 'active',
              categoryName: p.category?.name ?? '',
              categorySlug: p.category?.slug ?? '',
            };
          })
          .filter(Boolean),
        createdAt: lb.createdAt.toISOString(),
        updatedAt: lb.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError('GET /api/lookbooks', error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = lookbookSchema.safeParse(bodyResult.data);
  if (!parsed.success) return validationError(parsed.error);

  const data = parsed.data;
  const slug = data.slug || slugify(`look-${data.stopNumber}-${data.title}`);

  try {
    await connectDB();

    const validProducts: Array<{ product: Types.ObjectId; position: number }> = [];
    for (const item of data.products) {
      if (!isValidObjectId(item.productId)) continue;
      const exists = await Product.exists({ _id: item.productId });
      if (exists) {
        validProducts.push({
          product: new Types.ObjectId(item.productId),
          position: item.position,
        });
      }
    }

    if (data.isFeatured) {
      await Lookbook.updateMany({ isFeatured: true }, { $set: { isFeatured: false } });
    }

    const created = await Lookbook.create({
      stopNumber: data.stopNumber,
      slug,
      title: data.title,
      description: data.description,
      bannerImage: data.bannerImage,
      galleryImages: data.galleryImages,
      displayOrder: data.displayOrder,
      isActive: data.isActive,
      isFeatured: data.isFeatured,
      products: validProducts,
    });

    return jsonOk(
      {
        lookbook: {
          id: created._id.toString(),
          stopNumber: created.stopNumber,
          slug: created.slug,
          title: created.title,
          description: created.description,
          bannerImage: created.bannerImage,
          galleryImages: created.galleryImages,
          displayOrder: created.displayOrder,
          isActive: created.isActive,
          isFeatured: created.isFeatured,
          pinCount: 0,
          products: [],
          createdAt: created.createdAt.toISOString(),
        },
      },
      201,
    );
  } catch (error) {
    return handleApiError(
      'POST /api/lookbooks',
      error,
      'A Lookbook with this slug already exists.',
    );
  }
}

