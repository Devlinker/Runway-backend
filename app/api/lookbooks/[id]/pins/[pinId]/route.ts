import { type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { connectDB, isValidObjectId } from '@/lib/db/mongoose';
import { LookbookPin, Product } from '@/lib/models';
import {
  handleApiError,
  jsonError,
  jsonOk,
  readJsonBody,
  validationError,
} from '@/lib/utils/api';
import { lookbookPinSchema } from '@/lib/validation/schemas';

export async function PUT(
  request: NextRequest,
  context: RouteContext<'/api/lookbooks/[id]/pins/[pinId]'>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id, pinId } = await context.params;
  if (!isValidObjectId(id) || !isValidObjectId(pinId)) {
    return jsonError('Invalid lookbook or pin ID.', 400);
  }

  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = lookbookPinSchema.safeParse(bodyResult.data);
  if (!parsed.success) return validationError(parsed.error);

  const data = parsed.data;
  if (!isValidObjectId(data.productId)) {
    return jsonError('Invalid product selected.', 400);
  }

  try {
    await connectDB();
    const product = await Product.findById(data.productId).lean();
    if (!product) return jsonError('Product not found.', 404);

    const updated = await LookbookPin.findOneAndUpdate(
      { _id: pinId, lookbook: id },
      {
        $set: {
          product: product._id,
          ...(data.imageUrl ? { imageUrl: data.imageUrl } : {}),
          pinNumber: data.pinNumber,
          xPercent: Number(data.xPercent.toFixed(2)),
          yPercent: Number(data.yPercent.toFixed(2)),
          label: data.label,
        },
      },
      { new: true, runValidators: true },
    ).lean();

    if (!updated) return jsonError('Pin not found.', 404);

    return jsonOk({
      pin: {
        id: updated._id.toString(),
        productId: product._id.toString(),
        productName: product.name,
        productBrand: product.brand ?? '',
        productPrice: product.discountPrice ?? product.price,
        productThumbnail: product.images?.[0] ?? '',
        productSku: product.sku,
        imageUrl: updated.imageUrl,
        pinNumber: updated.pinNumber,
        xPercent: updated.xPercent,
        yPercent: updated.yPercent,
        label: updated.label,
      },
    });
  } catch (error) {
    return handleApiError('PUT /api/lookbooks/[id]/pins/[pinId]', error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext<'/api/lookbooks/[id]/pins/[pinId]'>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id, pinId } = await context.params;
  if (!isValidObjectId(id) || !isValidObjectId(pinId)) {
    return jsonError('Invalid lookbook or pin ID.', 400);
  }

  try {
    await connectDB();
    const deleted = await LookbookPin.findOneAndDelete({
      _id: pinId,
      lookbook: id,
    }).lean();
    if (!deleted) return jsonError('Pin not found.', 404);
    return jsonOk({ ok: true, id: pinId });
  } catch (error) {
    return handleApiError('DELETE /api/lookbooks/[id]/pins/[pinId]', error);
  }
}

