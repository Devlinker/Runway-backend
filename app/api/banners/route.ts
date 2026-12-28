import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { connectDB } from '@/lib/db/mongoose';
import { Lookbook } from '@/lib/models';
import { handleApiError, jsonOk } from '@/lib/utils/api';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    await connectDB();
    const lookbooks = await Lookbook.find()
      .sort({ displayOrder: 1, createdAt: 1 })
      .select('stopNumber title bannerImage galleryImages isActive isFeatured')
      .lean();

    const usageMap = new Map<string, Array<{ id: string; stopNumber: string; title: string; role: 'banner' | 'gallery' }>>();
    for (const lb of lookbooks) {
      const add = (url: string, role: 'banner' | 'gallery') => {
        if (!url) return;
        const list = usageMap.get(url) ?? [];
        list.push({ id: lb._id.toString(), stopNumber: lb.stopNumber, title: lb.title, role });
        usageMap.set(url, list);
      };
      add(lb.bannerImage, 'banner');
      for (const g of lb.galleryImages ?? []) add(g, 'gallery');
    }

    const uploadsDir = path.join(process.cwd(), 'storage', 'uploads');
    const uploadedFiles: Array<{ url: string; filename: string; size: number; uploadedAt: string }> = [];
    try {
      const names = await readdir(uploadsDir);
      for (const filename of names) {
        if (!/\.(jpg|jpeg|png|webp|gif)$/i.test(filename)) continue;
        const info = await stat(path.join(uploadsDir, filename));
        uploadedFiles.push({
          url: `/api/uploads/${filename}`,
          filename,
          size: info.size,
          uploadedAt: info.mtime.toISOString(),
        });
      }
      uploadedFiles.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
    } catch {
      // directory not created yet
    }

    const allUrls = new Set<string>([
      ...usageMap.keys(),
      ...uploadedFiles.map((f) => f.url),
    ]);

    const assets = [...allUrls].map((url) => {
      const file = uploadedFiles.find((f) => f.url === url);
      return {
        url,
        source: file ? 'uploaded' : 'external',
        size: file?.size ?? null,
        uploadedAt: file?.uploadedAt ?? null,
        usedIn: usageMap.get(url) ?? [],
      };
    });

    return jsonOk({
      assets,
      lookbooks: lookbooks.map((lb) => ({
        id: lb._id.toString(),
        stopNumber: lb.stopNumber,
        title: lb.title,
        bannerImage: lb.bannerImage,
        galleryCount: lb.galleryImages?.length ?? 0,
        isActive: lb.isActive,
        isFeatured: lb.isFeatured,
      })),
    });
  } catch (error) {
    return handleApiError('GET /api/banners', error);
  }
}

