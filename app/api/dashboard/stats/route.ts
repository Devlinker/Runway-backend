import { type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { connectDB, getMongoDbName } from '@/lib/db/mongoose';
import {
  BundleOffer,
  Category,
  Lookbook,
  LookbookPin,
  Product,
  StoreSetting,
} from '@/lib/models';
import { handleApiError, jsonOk } from '@/lib/utils/api';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    await connectDB();

    const [
      totalLooks,
      activeLookbooks,
      totalProducts,
      totalCategories,
      totalPins,
      activeBundles,
      recentLooks,
      setting,
    ] = await Promise.all([
      Lookbook.countDocuments(),
      Lookbook.countDocuments({ isActive: true }),
      Product.countDocuments(),
      Category.countDocuments(),
      LookbookPin.countDocuments(),
      BundleOffer.countDocuments({ isActive: true }),
      Lookbook.find()
        .sort({ displayOrder: 1, createdAt: -1 })
        .limit(6)
        .lean(),
      StoreSetting.findOne({ key: 'default' }).lean(),
    ]);

    const pinCounts = await LookbookPin.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$lookbook', count: { $sum: 1 } } },
    ]);
    const pinMap = new Map<string, number>();
    for (const row of pinCounts) {
      if (row._id) pinMap.set(row._id.toString(), row.count);
    }

    return jsonOk({
      databaseName: getMongoDbName(),
      currency: setting?.currency ?? 'USD',
      storeName: setting?.storeName ?? 'Runway Lookbook',
      storefrontUrl: setting?.storefrontUrl ?? (process.env.STOREFRONT_ORIGIN || 'http://localhost:3001'),
      totalLooks,
      activeLookbooks,
      totalProducts,
      totalCategories,
      totalPins,
      activeBundles,
      recentLooks: recentLooks.map((lb) => ({
        id: lb._id.toString(),
        stopNumber: lb.stopNumber,
        title: lb.title,
        bannerImage: lb.bannerImage,
        isActive: lb.isActive,
        isFeatured: lb.isFeatured,
        productCount: lb.products.length,
        pinCount: pinMap.get(lb._id.toString()) ?? 0,
        displayOrder: lb.displayOrder,
      })),
    });
  } catch (error) {
    return handleApiError('GET /api/dashboard/stats', error);
  }
}

