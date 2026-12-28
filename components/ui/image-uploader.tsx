'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { ImagePlus, Link2, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Input } from './primitives';

export function ImageUploader({
  values,
  onChange,
  multiple = true,
  placeholder = 'Or paste image URL (e.g. /api/uploads/... or https://...)',
}: {
  values: string[];
  onChange: (urls: string[]) => void;
  multiple?: boolean;
  placeholder?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const files = multiple ? Array.from(fileList) : [fileList[0]];
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/upload', {
          method: 'POST',
          credentials: 'same-origin',
          body: fd,
        });
        const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
        if (!res.ok || !data.url) {
          toast.error(data.error || `Failed to upload ${file.name}.`);
          continue;
        }
        urls.push(data.url);
      }
      if (urls.length > 0) {
        onChange(multiple ? [...values, ...urls] : [urls[0]]);
        toast.success(urls.length === 1 ? 'Image uploaded.' : `${urls.length} images uploaded.`);
      }
    } catch {
      toast.error('Network error while uploading image.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function addUrl() {
    const trimmed = urlDraft.trim();
    if (!trimmed) return;
    if (
      !trimmed.startsWith('http://') &&
      !trimmed.startsWith('https://') &&
      !trimmed.startsWith('/')
    ) {
      toast.error('Enter a valid URL or /path.');
      return;
    }
    onChange(multiple ? [...values, trimmed] : [trimmed]);
    setUrlDraft('');
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple={multiple}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />
        <Button
          type="button"
          variant="secondary"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
          )}
          {uploading ? 'Uploading…' : 'Upload'}
        </Button>
        <div className="flex min-w-[200px] flex-1 items-center gap-2">
          <div className="relative flex-1">
            <Link2
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder={placeholder}
              className="pl-8 text-xs"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addUrl();
                }
              }}
            />
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={addUrl}>
            Add
          </Button>
        </div>
      </div>

      {values.length > 0 && (
        <div className="flex flex-wrap gap-2.5">
          {values.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="relative h-20 w-20 overflow-hidden rounded-lg border border-border bg-subtle"
            >
              <Image src={url} alt={`Preview ${idx + 1}`} fill sizes="80px" className="object-cover" />
              <button
                type="button"
                onClick={() => onChange(values.filter((_, i) => i !== idx))}
                aria-label="Remove image"
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded bg-black/80 text-white hover:bg-red-600"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

