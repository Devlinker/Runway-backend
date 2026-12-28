import { Types } from 'mongoose';
import { type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { connectDB, getMongoDbName } from '@/lib/db/mongoose';
import { StoreSetting } from '@/lib/models';
import { handleApiError, jsonOk, readJsonBody, validationError } from '@/lib/utils/api';
import { settingsSchema } from '@/lib/validation/schemas';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    await connectDB();
    let setting = await StoreSetting.findOne({ key: 'default' }).lean();
    if (!setting) {
      const created = await StoreSetting.create({
        key: 'default',
        storeName: 'Runway Lookbook',
        currency: 'USD',
        defaultBundleDiscount: 10,
        storefrontUrl: process.env.STOREFRONT_ORIGIN || 'http://localhost:3001',
      });
      setting = created.toObject();
    }

    return jsonOk({
      databaseName: getMongoDbName(),
      storefrontOrigin: process.env.STOREFRONT_ORIGIN || 'http://localhost:3001',
      admin: auth.admin,
      settings: {
        storeName: setting.storeName,
        supportEmail: setting.supportEmail ?? '',
        currency: setting.currency ?? 'USD',
        defaultBundleDiscount: setting.defaultBundleDiscount ?? 10,
        storefrontUrl: setting.storefrontUrl ?? 'http://localhost:3001',
        updatedAt: setting.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError('GET /api/settings', error);
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = settingsSchema.safeParse(bodyResult.data);
  if (!parsed.success) return validationError(parsed.error);

  try {
    await connectDB();
    const updated = await StoreSetting.findOneAndUpdate(
      { key: 'default' },
      { $set: { ...parsed.data, updatedBy: new Types.ObjectId(auth.admin.id) } },
      { new: true, upsert: true, runValidators: true },
    ).lean();

    return jsonOk({
      settings: {
        storeName: updated.storeName,
        supportEmail: updated.supportEmail ?? '',
        currency: updated.currency,
        defaultBundleDiscount: updated.defaultBundleDiscount ?? 10,
        storefrontUrl: updated.storefrontUrl,
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError('PUT /api/settings', error);
  }
}

