import { BUILTIN_FONTS } from '../data/weddingConfig';

export interface UploadedFontItem {
  id: string;
  name: string;
  family: string;
  mimeType: string;
  dataBase64: string;
}

const loadedFontFamilies = new Set<string>();

function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(new ArrayBuffer(len));
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Registers an uploaded custom font into `document.fonts` via the native FontFace API.
 */
export async function registerCustomFontFace(font: UploadedFontItem): Promise<void> {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') return;
  if (!font.family || !font.dataBase64) return;
  const cacheKey = `${font.family}::${font.dataBase64.length}`;
  if (loadedFontFamilies.has(cacheKey)) return;

  try {
    const bytes = base64ToUint8Array(font.dataBase64);
    const face = new FontFace(font.family, bytes);
    const loaded = await face.load();
    document.fonts.add(loaded);
    loadedFontFamilies.add(cacheKey);
  } catch {
    // Ignore malformed font binary gracefully without breaking the page
  }
}

/**
 * Resolves a block's `fontId` to a CSS `fontFamily` string, supporting default,
 * built-in curated fonts, and dynamically uploaded custom fonts.
 */
export function resolveFontFamily(
  fontId: string | undefined,
  customFonts: UploadedFontItem[]
): string | undefined {
  if (!fontId) return undefined;
  const builtin = BUILTIN_FONTS.find((f) => f.id === fontId);
  if (builtin && builtin.family) return builtin.family;
  const uploaded = customFonts.find((f) => f.id === fontId);
  if (uploaded && uploaded.family) {
    return `'${uploaded.family}', 'Vazirmatn', serif`;
  }
  return undefined;
}
