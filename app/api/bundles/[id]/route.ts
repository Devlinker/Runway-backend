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

export async function PUT(
  request: NextRequest,
  context: RouteContext<'/api/bundles/[id]'>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return jsonError('Invalid bundle ID.', 400);

  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = bundleOfferSchema.safeParse(bodyResult.data);
  if (!parsed.success) return validationError(parsed.error);

  const data = parsed.data;
  if (!isValidObjectId(data.lookbookId)) {
    return jsonError('Invalid lookbook selected.', 400);
  }
  const uniqueProductIds = [...new Set(data.productIds)];
  if (uniqueProductIds.some((pid) => !isValidObjectId(pid))) {
    return jsonError('Invalid product ID in bundle.', 400);
  }

  try {
    await connectDB();
    const [lb, products] = await Promise.all([
      Lookbook.findById(data.lookbookId).lean(),
      Product.find({ _id: { $in: uniqueProductIds } }).lean(),
    ]);
    if (!lb) return jsonError('Lookbook not found.', 404);
    if (products.length < 2) {
      return jsonError('Select at least 2 existing products.', 400);
    }

    const originalTotal = round2(
      products.reduce((sum, p) => sum + (p.discountPrice ?? p.price), 0),
    );
    const computedBundlePrice = round2(
      originalTotal * (1 - data.discountPercentage / 100),
    );
    const finalBundlePrice =
      data.bundlePrice !== null ? round2(Math.min(data.bundlePrice, originalTotal)) : computedBundlePrice;

    const updated = await BundleOffer.findByIdAndUpdate(
      id,
      {
        $set: {
          title: data.title,
          lookbook: lb._id,
          products: products.map((p) => p._id),
          originalTotal,
          discountPercentage: data.discountPercentage,
          bundlePrice: finalBundlePrice,
          isActive: data.isActive,
        },
      },
      { new: true, runValidators: true },
    ).lean();

    if (!updated) return jsonError('Bundle offer not found.', 404);

    return jsonOk({
      bundle: {
        id: updated._id.toString(),
        title: updated.title,
        lookbookId: updated.lookbook.toString(),
        originalTotal: updated.originalTotal,
        discountPercentage: updated.discountPercentage,
        bundlePrice: updated.bundlePrice,
        isActive: updated.isActive,
      },
    });
  } catch (error) {
    return handleApiError('PUT /api/bundles/[id]', error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext<'/api/bundles/[id]'>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return jsonError('Invalid bundle ID.', 400);

  try {
    await connectDB();
    const deleted = await BundleOffer.findByIdAndDelete(id).lean();
    if (!deleted) return jsonError('Bundle offer not found.', 404);
    return jsonOk({ ok: true, id });
  } catch (error) {
    return handleApiError('DELETE /api/bundles/[id]', error);
  }
}

