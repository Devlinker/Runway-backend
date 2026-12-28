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
import { escapeRegex, slugify } from '@/lib/utils/format';
import { productSchema } from '@/lib/validation/schemas';

export function serializeProduct(doc: {
  _id: { toString(): string };
  name: string;
  slug: string;
  brand?: string;
  description: string;
  shortDescription: string;
  images: string[];
  category: unknown;
  price: number;
  discountPrice: number | null;
  sku: string;
  stock: number;
  lowStockThreshold: number;
  sizes?: string[];
  colors?: string[];
  productUrl?: string;
  status: string;
  featured: boolean;
  soldCount: number;
  createdAt: Date;
  updatedAt: Date;
}) {
  const cat = doc.category as
    | { _id?: { toString(): string }; name?: string; slug?: string }
    | null;
  return {
    id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    brand: doc.brand ?? '',
    description: doc.description ?? '',
    shortDescription: doc.shortDescription ?? '',
    images: doc.images ?? [],
    categoryId: cat?._id?.toString() ?? '',
    categoryName: cat?.name ?? 'Uncategorized',
    categorySlug: cat?.slug ?? '',
    price: doc.price,
    discountPrice: doc.discountPrice ?? null,
    sku: doc.sku,
    stock: doc.stock,
    lowStockThreshold: doc.lowStockThreshold ?? 10,
    sizes: doc.sizes ?? [],
    colors: doc.colors ?? [],
    productUrl: doc.productUrl ?? '',
    status: doc.status,
    featured: Boolean(doc.featured),
    soldCount: doc.soldCount ?? 0,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const params = request.nextUrl.searchParams;
  const search = params.get('search')?.trim() ?? '';
  const category = params.get('category')?.trim() ?? '';
  const status = params.get('status')?.trim() ?? '';
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.get('limit') ?? 12) || 12));

  try {
    await connectDB();
    const filter: Record<string, unknown> = {};
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { brand: rx }, { sku: rx }, { slug: rx }];
    }
    if (category && isValidObjectId(category)) filter.category = category;
    if (['active', 'inactive', 'draft', 'archived'].includes(status)) filter.status = status;

    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('category', 'name slug')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);

    return jsonOk({
      products: products.map(serializeProduct),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    return handleApiError('GET /api/products', error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = productSchema.safeParse(bodyResult.data);
  if (!parsed.success) return validationError(parsed.error);

  const data = parsed.data;
  if (!isValidObjectId(data.category)) {
    return jsonError('Invalid category selected.', 400, { category: ['Invalid category selected.'] });
  }

  try {
    await connectDB();
    const cat = await Category.findById(data.category).lean();
    if (!cat) {
      return jsonError('Selected category does not exist.', 400, {
        category: ['Selected category does not exist.'],
      });
    }

    const slug = data.slug || slugify(data.name);
    const created = await Product.create({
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
    });

    return jsonOk({ product: serializeProduct({ ...created.toObject(), category: cat }) }, 201);
  } catch (error) {
    return handleApiError(
      'POST /api/products',
      error,
      'A product with this slug or SKU already exists.',
    );
  }
}

