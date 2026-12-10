import { useEffect, useState } from 'react';

const cutoutCache = new Map<string, string>();

/**
 * Removes connected outer near-white background pixels via border BFS flood-fill,
 * preserving interior bright white petals and specular highlights while producing
 * a clean transparent PNG with soft anti-aliased edges.
 */
async function createTransparentCutout(src: string, threshold: number): Promise<string> {
  const cacheKey = `${src}::${threshold}`;
  const cached = cutoutCache.get(cacheKey);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h) {
          resolve(src);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(src);
          return;
        }

        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;
        const total = w * h;
        const visited = new Uint8Array(total);
        const removed = new Uint8Array(total);

        const isNearWhite = (idx: number): boolean => {
          const offset = idx * 4;
          const r = data[offset];
          const g = data[offset + 1];
          const b = data[offset + 2];
          return r >= threshold && g >= threshold && b >= threshold;
        };

        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const enqueueIfWhite = (x: number, y: number) => {
          const idx = y * w + x;
          if (visited[idx]) return;
          if (isNearWhite(idx)) {
            visited[idx] = 1;
            removed[idx] = 1;
            queue[tail++] = idx;
          }
        };

        for (let x = 0; x < w; x++) {
          enqueueIfWhite(x, 0);
          enqueueIfWhite(x, h - 1);
        }
        for (let y = 1; y < h - 1; y++) {
          enqueueIfWhite(0, y);
          enqueueIfWhite(w - 1, y);
        }

        while (head < tail) {
          const idx = queue[head++];
          const x = idx % w;
          const y = (idx - x) / w;
          if (x > 0) enqueueIfWhite(x - 1, y);
          if (x < w - 1) enqueueIfWhite(x + 1, y);
          if (y > 0) enqueueIfWhite(x, y - 1);
          if (y < h - 1) enqueueIfWhite(x, y + 1);
        }

        // Clear removed background pixels and softly feather 1px edge neighbors
        for (let i = 0; i < total; i++) {
          const offset = i * 4;
          if (removed[i]) {
            data[offset + 3] = 0;
          } else {
            const x = i % w;
            const y = (i - x) / w;
            let removedNeighbors = 0;
            if (x > 0 && removed[i - 1]) removedNeighbors++;
            if (x < w - 1 && removed[i + 1]) removedNeighbors++;
            if (y > 0 && removed[i - w]) removedNeighbors++;
            if (y < h - 1 && removed[i + w]) removedNeighbors++;
            if (removedNeighbors > 0) {
              const lum = (data[offset] + data[offset + 1] + data[offset + 2]) / 3;
              if (lum > threshold - 26) {
                const factor = Math.max(0, 1 - removedNeighbors * 0.24);
                data[offset + 3] = Math.round(data[offset + 3] * factor);
              }
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);
        const resultUrl = canvas.toDataURL('image/png');
        cutoutCache.set(cacheKey, resultUrl);
        resolve(resultUrl);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

export function useTransparentCutout(src: string, threshold = 236): string {
  const [processedSrc, setProcessedSrc] = useState<string>(() => {
    return cutoutCache.get(`${src}::${threshold}`) ?? src;
  });

  useEffect(() => {
    let active = true;
    setProcessedSrc(cutoutCache.get(`${src}::${threshold}`) ?? src);
    createTransparentCutout(src, threshold).then((url) => {
      if (active) setProcessedSrc(url);
    });
    return () => {
      active = false;
    };
  }, [src, threshold]);

  return processedSrc;
}
