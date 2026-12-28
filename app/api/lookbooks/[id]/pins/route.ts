import { Types } from 'mongoose';
import { type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { connectDB, isValidObjectId } from '@/lib/db/mongoose';
import { Lookbook, LookbookPin, Product } from '@/lib/models';
import {
  handleApiError,
  jsonError,
  jsonOk,
  readJsonBody,
  validationError,
} from '@/lib/utils/api';
import { lookbookPinSchema } from '@/lib/validation/schemas';

export async function GET(
  request: NextRequest,
  context: RouteContext<'/api/lookbooks/[id]/pins'>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return jsonError('Invalid lookbook ID.', 400);

  try {
    await connectDB();
    const lb = await Lookbook.findById(id).select('bannerImage').lean();
    if (!lb) return jsonError('Lookbook not found.', 404);

    const pins = await LookbookPin.find({ lookbook: id })
      .populate('product', 'name brand price discountPrice images sku')
      .sort({ pinNumber: 1 })
      .lean();

    return jsonOk({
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
    });
  } catch (error) {
    return handleApiError('GET /api/lookbooks/[id]/pins', error);
  }
}

export async function POST(
  request: NextRequest,
  context: RouteContext<'/api/lookbooks/[id]/pins'>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return jsonError('Invalid lookbook ID.', 400);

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
    const [lb, product] = await Promise.all([
      Lookbook.findById(id).select('bannerImage products').lean(),
      Product.findById(data.productId).lean(),
    ]);
    if (!lb) return jsonError('Lookbook not found.', 404);
    if (!product) return jsonError('Product not found.', 404);

    const pin = await LookbookPin.create({
      lookbook: lb._id,
      product: product._id,
      imageUrl: data.imageUrl || lb.bannerImage,
      pinNumber: data.pinNumber,
      xPercent: Number(data.xPercent.toFixed(2)),
      yPercent: Number(data.yPercent.toFixed(2)),
      label: data.label,
    });

    return jsonOk(
      {
        pin: {
          id: pin._id.toString(),
          productId: product._id.toString(),
          productName: product.name,
          productBrand: product.brand ?? '',
          productPrice: product.discountPrice ?? product.price,
          productThumbnail: product.images?.[0] ?? '',
          productSku: product.sku,
          imageUrl: pin.imageUrl,
          pinNumber: pin.pinNumber,
          xPercent: pin.xPercent,
          yPercent: pin.yPercent,
          label: pin.label,
        },
      },
      201,
    );
  } catch (error) {
    return handleApiError('POST /api/lookbooks/[id]/pins', error);
  }
}

