export interface ImageCompressOptions {
  maxDimension?: number;
  maxChars?: number;
  preserveTransparency?: boolean;
}

/**
 * Compresses a user-selected image File into a lightweight data URL
 * sized safely for Firestore document persistence (< 1MB total document cap).
 */
export async function compressImageFileToDataUrl(
  file: File,
  options: ImageCompressOptions = {}
): Promise<string> {
  const { maxDimension = 680, maxChars = 95_000, preserveTransparency = false } = options;

  if (!file.type.startsWith('image/')) {
    throw new Error('لطفاً یک فایل تصویری معتبر (JPG، PNG یا WebP) انتخاب کنید.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('خواندن فایل تصویر ناموفق بود.'));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      throw new Error('ابعاد تصویر معتبر نیست.');
    }

    const useWebp =
      preserveTransparency && (file.type === 'image/png' || file.type === 'image/webp');
    const mime = useWebp ? 'image/webp' : 'image/jpeg';

    let currentMax = maxDimension;
    let bestDataUrl = '';

    for (let attempt = 0; attempt < 5; attempt++) {
      const scale = Math.min(1, currentMax / Math.max(srcW, srcH));
      const w = Math.max(1, Math.round(srcW * scale));
      const h = Math.max(1, Math.round(srcH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('مرورگر امکان پردازش تصویر را ندارد.');
      }

      if (!useWebp) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);

      for (const quality of [0.84, 0.72, 0.6, 0.48]) {
        const candidate = canvas.toDataURL(mime, quality);
        bestDataUrl = candidate;
        if (candidate.length <= maxChars) {
          return candidate;
        }
      }

      currentMax = Math.round(currentMax * 0.72);
    }

    if (bestDataUrl.length <= maxChars * 1.15) {
      return bestDataUrl;
    }

    throw new Error('حجم تصویر بیش از حد مجاز است. لطفاً تصویر سبک‌تری انتخاب کنید.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
