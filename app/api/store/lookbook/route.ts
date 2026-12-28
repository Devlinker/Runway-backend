import { Types } from 'mongoose';
import { type NextRequest } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import {
  BundleOffer,
  Lookbook,
  LookbookPin,
  Product,
  StoreSetting,
} from '@/lib/models';
import { corsJson, corsPreflight } from '@/lib/utils/cors';

function absoluteAssetUrl(request: Request, url: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/api/uploads/')) {
    const origin = new URL(request.url).origin;
    return `${origin}${url}`;
  }
  return url;
}

function mapCategoryBucket(slug: string): 'footwear' | 'bottom' | 'top' {
  const s = slug.toLowerCase();
  if (s.includes('shoe') || s.includes('foot') || s.includes('sneaker')) return 'footwear';
  if (s.includes('bottom') || s.includes('pant') || s.includes('denim') || s.includes('trouser')) return 'bottom';
  return 'top';
}

export async function OPTIONS(request: NextRequest) {
  return corsPreflight(request);
}

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const [setting, activeProducts, activeLookbooks, allPins, activeBundles] =
      await Promise.all([
        StoreSetting.findOne({ key: 'default' }).lean(),
        Product.find({ status: 'active' }).populate('category', 'name slug').lean(),
        Lookbook.find({ isActive: true }).sort({ displayOrder: 1, createdAt: 1 }).lean(),
        LookbookPin.find().sort({ pinNumber: 1 }).lean(),
        BundleOffer.find({ isActive: true }).lean(),
      ]);

    const productByMongoId = new Map<string, {
      id: string;
      mongoId: string;
      vendor: string;
      name: string;
      price: number;
      salePrice: number | null;
      sizes: string[];
      colors: string[];
      thumbnail: string;
      images: string[];
      url: string;
      category: 'footwear' | 'bottom' | 'top';
      categoryName: string;
      categorySlug: string;
      stock: number;
      sku: string;
    }>();

    const productsRecord: Record<string, ReturnType<typeof productByMongoId.get>> = {};

    for (const p of activeProducts) {
      const cat = p.category as unknown as { name?: string; slug?: string } | null;
      const catSlug = cat?.slug ?? '';
      const mapped = {
        id: p.slug,
        mongoId: p._id.toString(),
        vendor: p.brand || 'RUNWAY',
        name: p.name,
        price: p.discountPrice ?? p.price,
        salePrice: p.discountPrice ?? null,
        sizes: p.sizes?.length ? p.sizes : ['S', 'M', 'L'],
        colors: p.colors ?? [],
        thumbnail: absoluteAssetUrl(request, p.images?.[0] ?? ''),
        images: (p.images ?? []).map((u) => absoluteAssetUrl(request, u)),
        url: p.productUrl || `#product-${p.slug}`,
        category: mapCategoryBucket(catSlug),
        categoryName: cat?.name ?? 'General',
        categorySlug: catSlug,
        stock: p.stock,
        sku: p.sku,
      };
      productByMongoId.set(p._id.toString(), mapped);
      productsRecord[p.slug] = mapped;
    }

    const pinsByLook = new Map<string, typeof allPins>();
    for (const pin of allPins) {
      const key = pin.lookbook.toString();
      const arr = pinsByLook.get(key) ?? [];
      arr.push(pin);
      pinsByLook.set(key, arr);
    }

    const bundleByLook = new Map<string, (typeof activeBundles)[number]>();
    for (const b of activeBundles) {
      bundleByLook.set(b.lookbook.toString(), b);
    }

    const looks = activeLookbooks.map((lb) => {
      const lbId = lb._id.toString();
      const orderedItems = [...(lb.products ?? [])]
        .sort((a, b) => a.position - b.position)
        .map((item) => productByMongoId.get((item.product as Types.ObjectId).toString()))
        .filter((item): item is NonNullable<typeof item> => Boolean(item));

      const rawPins = pinsByLook.get(lbId) ?? [];
      const pins = rawPins
        .map((pin) => {
          const prod = productByMongoId.get(pin.product.toString());
          if (!prod) return null;
          return {
            id: pin._id.toString(),
            index: pin.pinNumber,
            productId: prod.id,
            xPercent: pin.xPercent,
            yPercent: pin.yPercent,
            label: pin.label,
            imageUrl: absoluteAssetUrl(request, pin.imageUrl || lb.bannerImage),
          };
        })
        .filter((p): p is NonNullable<typeof p> => Boolean(p));

      const bundle = bundleByLook.get(lbId);

      // Compatibility pointers for Runway's 3-item stage
      const shoe = orderedItems.find((p) => p.category === 'footwear') ?? orderedItems[0];
      const bottom = orderedItems.find((p) => p.category === 'bottom') ?? orderedItems[1] ?? orderedItems[0];
      const top = orderedItems.find((p) => p.category === 'top') ?? orderedItems[2] ?? orderedItems[0];
      const shoePin = pins.find((p) => p.index === 1) ?? pins[0];

      return {
        id: lbId,
        stop: lb.stopNumber,
        photoId: lb.slug,
        label: lb.title,
        description: lb.description,
        figure: absoluteAssetUrl(request, lb.bannerImage),
        galleryImages: (lb.galleryImages ?? []).map((u) => absoluteAssetUrl(request, u)),
        isFeatured: lb.isFeatured,
        displayOrder: lb.displayOrder,
        shoeId: shoe?.id ?? '',
        bottomId: bottom?.id ?? '',
        topId: top?.id ?? '',
        shoeX: shoePin?.xPercent ?? 32,
        products: orderedItems.map((p, idx) => ({ position: idx + 1, ...p })),
        pins,
        bundle: bundle
          ? {
              id: bundle._id.toString(),
              title: bundle.title,
              productIds: bundle.products
                .map((pid) => productByMongoId.get(pid.toString())?.id)
                .filter((x): x is string => Boolean(x)),
              originalTotal: bundle.originalTotal,
              discountPercentage: bundle.discountPercentage,
              bundlePrice: bundle.bundlePrice,
            }
          : null,
      };
    });

    const discountRate = (setting?.defaultBundleDiscount ?? 10) / 100;

    return corsJson(request, {
      currency: setting?.currency ?? 'USD',
      bundleDiscountRate: discountRate,
      products: productsRecord,
      looks,
    });
  } catch (error) {
    console.error('[GET /api/store/lookbook]', error);
    return corsJson(request, { error: 'Unable to load lookbook data.' }, 500);
  }
}

