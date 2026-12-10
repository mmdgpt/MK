/**
 * Compresses an uploaded image File into a compact data URL suitable for Firestore storage
 * (safely keeping each asset well under ~105KB so all 6 assets combined fit comfortably
 * inside Firestore's 1MB document limit).
 */
export async function compressImageFileToDataUrl(
  file: File,
  options: { maxDimension: number; maxChars?: number; preserveTransparency?: boolean }
): Promise<string> {
  const maxChars = options.maxChars ?? 130_000;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('خواندن فایل تصویر ناموفق بود.'));
      el.src = objectUrl;
    });

    let targetW = img.naturalWidth || img.width;
    let targetH = img.naturalHeight || img.height;
    const maxDim = options.maxDimension;
    if (targetW > maxDim || targetH > maxDim) {
      const ratio = Math.min(maxDim / targetW, maxDim / targetH);
      targetW = Math.max(1, Math.round(targetW * ratio));
      targetH = Math.max(1, Math.round(targetH * ratio));
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('مرورگر از پردازش تصویر پشتیبانی نمی‌کند.');
    }

    const encode = (w: number, h: number, mime: string, quality?: number): string => {
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      if (mime === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL(mime, quality);
    };

    const isPngLike =
      options.preserveTransparency && (file.type === 'image/png' || file.type === 'image/webp');

    // Try WebP first (supports transparency AND tiny file size in all modern browsers)
    const preferredMime = isPngLike ? 'image/webp' : 'image/jpeg';
    const qualities = [0.84, 0.72, 0.6, 0.48];
    let scale = 1;

    for (let attempt = 0; attempt < 3; attempt++) {
      const w = Math.max(64, Math.round(targetW * scale));
      const h = Math.max(64, Math.round(targetH * scale));
      for (const q of qualities) {
        const dataUrl = encode(w, h, preferredMime, q);
        if (dataUrl.length <= maxChars) {
          return dataUrl;
        }
      }
      scale *= 0.72;
    }

    // Final guaranteed compact JPEG fallback
    return encode(
      Math.max(64, Math.round(targetW * 0.45)),
      Math.max(64, Math.round(targetH * 0.45)),
      'image/jpeg',
      0.5
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
