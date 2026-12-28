import { type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { connectDB, isValidObjectId } from '@/lib/db/mongoose';
import { Category, Product } from '@/lib/models';
import {
  handleApiError,
  jsonError,
  jsonOk,
  readJsonBody,
  validationError,
} from '@/lib/utils/api';
import { slugify } from '@/lib/utils/format';
import { categorySchema } from '@/lib/validation/schemas';

export async function PUT(
  request: NextRequest,
  context: RouteContext<'/api/categories/[id]'>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return jsonError('Invalid category ID.', 400);

  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = categorySchema.safeParse(bodyResult.data);
  if (!parsed.success) return validationError(parsed.error);

  const data = parsed.data;
  const slug = data.slug || slugify(data.name);

  try {
    await connectDB();
    const updated = await Category.findByIdAndUpdate(
      id,
      { $set: { name: data.name, slug, description: data.description, image: data.image, status: data.status } },
      { new: true, runValidators: true },
    ).lean();
    if (!updated) return jsonError('Category not found.', 404);
    const productCount = await Product.countDocuments({ category: updated._id });

    return jsonOk({
      category: {
        id: updated._id.toString(),
        name: updated.name,
        slug: updated.slug,
        description: updated.description,
        image: updated.image,
        status: updated.status,
        productCount,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError(
      'PUT /api/categories/[id]',
      error,
      'A category with this slug already exists.',
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext<'/api/categories/[id]'>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return jsonError('Invalid category ID.', 400);

  try {
    await connectDB();
    const productCount = await Product.countDocuments({ category: id });
    if (productCount > 0) {
      return jsonError(
        `Cannot delete: ${productCount} ${productCount === 1 ? 'product belongs' : 'products belong'} to this category.`,
        409,
      );
    }
    const deleted = await Category.findByIdAndDelete(id).lean();
    if (!deleted) return jsonError('Category not found.', 404);
    return jsonOk({ ok: true, id });
  } catch (error) {
    return handleApiError('DELETE /api/categories/[id]', error);
  }
}

