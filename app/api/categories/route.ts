import { type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { connectDB } from '@/lib/db/mongoose';
import { Category, Product } from '@/lib/models';
import { handleApiError, jsonOk, readJsonBody, validationError } from '@/lib/utils/api';
import { escapeRegex, slugify } from '@/lib/utils/format';
import { categorySchema } from '@/lib/validation/schemas';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const search = request.nextUrl.searchParams.get('search')?.trim() ?? '';
  const status = request.nextUrl.searchParams.get('status')?.trim() ?? '';

  try {
    await connectDB();
    const filter: Record<string, unknown> = {};
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { slug: rx }, { description: rx }];
    }
    if (status === 'active' || status === 'inactive') {
      filter.status = status;
    }

    const [categories, counts] = await Promise.all([
      Category.find(filter).sort({ createdAt: -1 }).lean(),
      Product.aggregate<{ _id: string; count: number }>([
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
    ]);
    const countMap = new Map<string, number>();
    for (const c of counts) {
      if (c._id) countMap.set(c._id.toString(), c.count);
    }

    return jsonOk({
      categories: categories.map((cat) => ({
        id: cat._id.toString(),
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        image: cat.image,
        status: cat.status,
        productCount: countMap.get(cat._id.toString()) ?? 0,
        createdAt: cat.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError('GET /api/categories', error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = categorySchema.safeParse(bodyResult.data);
  if (!parsed.success) return validationError(parsed.error);

  const data = parsed.data;
  const slug = data.slug || slugify(data.name);

  try {
    await connectDB();
    const category = await Category.create({
      name: data.name,
      slug,
      description: data.description,
      image: data.image,
      status: data.status,
    });

    return jsonOk(
      {
        category: {
          id: category._id.toString(),
          name: category.name,
          slug: category.slug,
          description: category.description,
          image: category.image,
          status: category.status,
          productCount: 0,
          createdAt: category.createdAt.toISOString(),
        },
      },
      201,
    );
  } catch (error) {
    return handleApiError(
      'POST /api/categories',
      error,
      'A category with this slug already exists.',
    );
  }
}

