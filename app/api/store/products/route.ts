import { type NextRequest } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { Product } from '@/lib/models';
import { corsJson, corsPreflight } from '@/lib/utils/cors';

export async function OPTIONS(request: NextRequest) {
  return corsPreflight(request);
}

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const origin = new URL(request.url).origin;
    const products = await Product.find({ status: 'active' })
      .populate('category', 'name slug')
      .sort({ createdAt: -1 })
      .lean();

    return corsJson(request, {
      products: products.map((p) => {
        const cat = p.category as unknown as { name?: string; slug?: string } | null;
        return {
          id: p._id.toString(),
          slug: p.slug,
          name: p.name,
          brand: p.brand ?? '',
          sku: p.sku,
          price: p.price,
          salePrice: p.discountPrice ?? null,
          stock: p.stock,
          sizes: p.sizes ?? [],
          colors: p.colors ?? [],
          description: p.description ?? '',
          images: (p.images ?? []).map((u) =>
            u.startsWith('/api/uploads/') ? `${origin}${u}` : u,
          ),
          categoryName: cat?.name ?? '',
          categorySlug: cat?.slug ?? '',
          productUrl: p.productUrl ?? '',
        };
      }),
    });
  } catch (error) {
    console.error('[GET /api/store/products]', error);
    return corsJson(request, { error: 'Unable to load products.' }, 500);
  }
}

