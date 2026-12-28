import { type NextRequest } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { Category } from '@/lib/models';
import { corsJson, corsPreflight } from '@/lib/utils/cors';

export async function OPTIONS(request: NextRequest) {
  return corsPreflight(request);
}

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const origin = new URL(request.url).origin;
    const categories = await Category.find({ status: 'active' })
      .sort({ name: 1 })
      .lean();

    return corsJson(request, {
      categories: categories.map((c) => ({
        id: c._id.toString(),
        name: c.name,
        slug: c.slug,
        description: c.description,
        image: c.image?.startsWith('/api/uploads/') ? `${origin}${c.image}` : c.image,
      })),
    });
  } catch (error) {
    console.error('[GET /api/store/categories]', error);
    return corsJson(request, { error: 'Unable to load categories.' }, 500);
  }
}

