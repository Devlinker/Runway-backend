import { type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { connectDB, isValidObjectId } from '@/lib/db/mongoose';
import { Category, Lookbook, LookbookPin, Product } from '@/lib/models';
import {
  handleApiError,
  jsonError,
  jsonOk,
  readJsonBody,
  validationError,
} from '@/lib/utils/api';
import { slugify } from '@/lib/utils/format';
import { productSchema } from '@/lib/validation/schemas';
import { serializeProduct } from '../route';

export async function GET(
  request: NextRequest,
  context: RouteContext<'/api/products/[id]'>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return jsonError('Invalid product ID.', 400);

  try {
    await connectDB();
    const product = await Product.findById(id).populate('category', 'name slug').lean();
    if (!product) return jsonError('Product not found.', 404);
    return jsonOk({ product: serializeProduct(product) });
  } catch (error) {
    return handleApiError('GET /api/products/[id]', error);
  }
}

export async function PUT(
  request: NextRequest,
  context: RouteContext<'/api/products/[id]'>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return jsonError('Invalid product ID.', 400);

  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = productSchema.safeParse(bodyResult.data);
  if (!parsed.success) return validationError(parsed.error);

  const data = parsed.data;
  if (!isValidObjectId(data.category)) {
    return jsonError('Invalid category selected.', 400);
  }

  try {
    await connectDB();
    const cat = await Category.findById(data.category).lean();
    if (!cat) return jsonError('Selected category does not exist.', 400);

    const slug = data.slug || slugify(data.name);
    const updated = await Product.findByIdAndUpdate(
      id,
      {
        $set: {
          name: data.name,
          slug,
          brand: data.brand,
          description: data.description,
          shortDescription: data.shortDescription,
          images: data.images,
          category: cat._id,
          price: data.price,
          discountPrice: data.discountPrice,
          sku: data.sku.toUpperCase(),
          stock: data.stock,
          lowStockThreshold: data.lowStockThreshold,
          sizes: data.sizes,
          colors: data.colors,
          productUrl: data.productUrl,
          status: data.status,
          featured: data.featured,
        },
      },
      { new: true, runValidators: true },
    )
      .populate('category', 'name slug')
      .lean();

    if (!updated) return jsonError('Product not found.', 404);
    return jsonOk({ product: serializeProduct(updated) });
  } catch (error) {
    return handleApiError(
      'PUT /api/products/[id]',
      error,
      'A product with this slug or SKU already exists.',
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext<'/api/products/[id]'>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return jsonError('Invalid product ID.', 400);

  try {
    await connectDB();
    const deleted = await Product.findByIdAndDelete(id).lean();
    if (!deleted) return jsonError('Product not found.', 404);

    // Clean up orphaned lookbook references and pins referencing this product
    await Promise.all([
      LookbookPin.deleteMany({ product: id }),
      Lookbook.updateMany(
        { 'products.product': id },
        { $pull: { products: { product: id } } },
      ),
    ]);

    return jsonOk({ ok: true, id });
  } catch (error) {
    return handleApiError('DELETE /api/products/[id]', error);
  }
}

