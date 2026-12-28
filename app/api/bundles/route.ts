import { Types } from 'mongoose';
import { type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { connectDB, isValidObjectId } from '@/lib/db/mongoose';
import { BundleOffer, Lookbook, Product } from '@/lib/models';
import {
  handleApiError,
  jsonError,
  jsonOk,
  readJsonBody,
  validationError,
} from '@/lib/utils/api';
import { bundleOfferSchema } from '@/lib/validation/schemas';

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    await connectDB();
    const bundles = await BundleOffer.find()
      .populate('lookbook', 'stopNumber title slug bannerImage isActive')
      .populate('products', 'name brand price discountPrice images sku')
      .sort({ createdAt: -1 })
      .lean();

    return jsonOk({
      bundles: bundles.map((b) => {
        const lb = b.lookbook as unknown as {
          _id?: Types.ObjectId;
          stopNumber?: string;
          title?: string;
          slug?: string;
          bannerImage?: string;
          isActive?: boolean;
        } | null;
        const prods = (b.products as unknown as Array<{
          _id: Types.ObjectId;
          name: string;
          brand?: string;
          price: number;
          discountPrice?: number | null;
          images?: string[];
          sku: string;
        }>).filter(Boolean);

        return {
          id: b._id.toString(),
          title: b.title,
          lookbookId: lb?._id?.toString() ?? '',
          lookbookStop: lb?.stopNumber ?? '',
          lookbookTitle: lb?.title ?? 'Deleted Lookbook',
          lookbookBanner: lb?.bannerImage ?? '',
          products: prods.map((p) => ({
            id: p._id.toString(),
            name: p.name,
            brand: p.brand ?? '',
            price: p.discountPrice ?? p.price,
            thumbnail: p.images?.[0] ?? '',
            sku: p.sku,
          })),
          originalTotal: b.originalTotal,
          discountPercentage: b.discountPercentage,
          bundlePrice: b.bundlePrice,
          isActive: b.isActive,
          createdAt: b.createdAt.toISOString(),
        };
      }),
    });
  } catch (error) {
    return handleApiError('GET /api/bundles', error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = bundleOfferSchema.safeParse(bodyResult.data);
  if (!parsed.success) return validationError(parsed.error);

  const data = parsed.data;
  if (!isValidObjectId(data.lookbookId)) {
    return jsonError('Invalid lookbook selected.', 400);
  }

  const uniqueProductIds = [...new Set(data.productIds)];
  if (uniqueProductIds.some((id) => !isValidObjectId(id))) {
    return jsonError('One or more product IDs are invalid.', 400);
  }
  if (uniqueProductIds.length < 2) {
    return jsonError('Select at least 2 distinct products for a bundle.', 400);
  }

  try {
    await connectDB();
    const [lb, products] = await Promise.all([
      Lookbook.findById(data.lookbookId).lean(),
      Product.find({ _id: { $in: uniqueProductIds } }).lean(),
    ]);
    if (!lb) return jsonError('Lookbook not found.', 404);
    if (products.length < 2) {
      return jsonError('At least 2 selected products must exist in MongoDB.', 400);
    }

    const originalTotal = round2(
      products.reduce((sum, p) => sum + (p.discountPrice ?? p.price), 0),
    );
    const computedBundlePrice = round2(
      originalTotal * (1 - data.discountPercentage / 100),
    );
    const finalBundlePrice =
      data.bundlePrice !== null ? round2(Math.min(data.bundlePrice, originalTotal)) : computedBundlePrice;

    const created = await BundleOffer.create({
      title: data.title,
      lookbook: lb._id,
      products: products.map((p) => p._id),
      originalTotal,
      discountPercentage: data.discountPercentage,
      bundlePrice: finalBundlePrice,
      isActive: data.isActive,
    });

    return jsonOk(
      {
        bundle: {
          id: created._id.toString(),
          title: created.title,
          lookbookId: lb._id.toString(),
          originalTotal,
          discountPercentage: created.discountPercentage,
          bundlePrice: created.bundlePrice,
          isActive: created.isActive,
        },
      },
      201,
    );
  } catch (error) {
    return handleApiError('POST /api/bundles', error);
  }
}

