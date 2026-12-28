import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/session';
import { jsonError, jsonOk } from '@/lib/utils/api';

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB for high-res lookbook banners

const ALLOWED_TYPES: Record<string, { ext: string; matches: (b: Buffer) => boolean }> = {
  'image/jpeg': {
    ext: 'jpg',
    matches: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  'image/png': {
    ext: 'png',
    matches: (b) =>
      b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
  'image/webp': {
    ext: 'webp',
    matches: (b) =>
      b.length >= 12 &&
      b.subarray(0, 4).toString('ascii') === 'RIFF' &&
      b.subarray(8, 12).toString('ascii') === 'WEBP',
  },
  'image/gif': {
    ext: 'gif',
    matches: (b) =>
      b.length >= 6 &&
      (b.subarray(0, 6).toString('ascii') === 'GIF87a' ||
        b.subarray(0, 6).toString('ascii') === 'GIF89a'),
  },
};

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return jsonError('Please attach an image file under "file".', 400);
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      return jsonError('Image must be between 1 byte and 8 MB.', 400);
    }
    const spec = ALLOWED_TYPES[file.type];
    if (!spec) {
      return jsonError('Only JPEG, PNG, WebP, and GIF images are supported.', 400);
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    if (!spec.matches(buffer)) {
      return jsonError('Uploaded file bytes do not match its image MIME type.', 400);
    }

    const uploadsDir = path.join(process.cwd(), 'storage', 'uploads');
    await mkdir(uploadsDir, { recursive: true });
    const filename = `${randomUUID()}.${spec.ext}`;
    await writeFile(path.join(uploadsDir, filename), buffer);

    return jsonOk(
      { url: `/api/uploads/${filename}`, filename, size: file.size, contentType: file.type },
      201,
    );
  } catch (error) {
    console.error('[POST /api/upload]', error);
    return jsonError('Failed to save uploaded image.', 500);
  }
}

