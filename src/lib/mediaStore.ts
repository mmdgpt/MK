import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { BackupFontRecord, BackupMusicRecord } from '../utils/backupPayload';
import { registerCustomFontFace, UploadedFontItem } from '../utils/customFonts';

export const MEDIA_COLLECTION_PATH = 'invitations/main/media';
const CHUNK_SIZE = 620_000; // Safe margin under Firestore's 1 MiB document cap
const MAX_AUDIO_BYTES = 4 * 1024 * 1024; // 4 MB max uploaded music
const MAX_FONT_BYTES = 1.5 * 1024 * 1024; // 1.5 MB max uploaded font

export interface CustomMusicState {
  mode: 'default' | 'url' | 'upload';
  url: string | null;
  name: string;
  mimeType: string;
}

export interface InvitationMediaBundle {
  music: CustomMusicState;
  fonts: UploadedFontItem[];
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return window.btoa(binary);
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(new ArrayBuffer(len));
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/mpeg' });
  return URL.createObjectURL(blob);
}

/**
 * Live-subscribes to `/invitations/main/media`, assembling chunked audio & custom fonts
 * and registering all custom uploaded fonts into `document.fonts`.
 */
export function subscribeInvitationMedia(
  onUpdate: (bundle: InvitationMediaBundle) => void
): () => void {
  let activeAudioBlobUrl: string | null = null;
  let lastAudioSignature = '';

  const unsub = onSnapshot(
    collection(db, 'invitations', 'main', 'media'),
    (snap) => {
      const docs = new Map<string, Record<string, unknown>>();
      snap.forEach((d) => docs.set(d.id, d.data()));

      // 1. Assemble custom music
      let music: CustomMusicState = {
        mode: 'default',
        url: null,
        name: 'ملودی رمانتیک پیش‌فرض',
        mimeType: '',
      };

      const audioMeta = docs.get('audio_meta');
      if (audioMeta && audioMeta.mode === 'url' && typeof audioMeta.url === 'string' && audioMeta.url.trim()) {
        if (activeAudioBlobUrl) {
          URL.revokeObjectURL(activeAudioBlobUrl);
          activeAudioBlobUrl = null;
        }
        lastAudioSignature = `url::${audioMeta.url}`;
        music = {
          mode: 'url',
          url: audioMeta.url.trim(),
          name: typeof audioMeta.name === 'string' && audioMeta.name ? audioMeta.name : 'لینک صوتی سفارشی',
          mimeType: typeof audioMeta.mimeType === 'string' ? audioMeta.mimeType : 'audio/mpeg',
        };
      } else if (audioMeta && audioMeta.mode === 'chunks') {
        const count = typeof audioMeta.chunkCount === 'number' ? audioMeta.chunkCount : 0;
        const mimeType =
          typeof audioMeta.mimeType === 'string' && audioMeta.mimeType
            ? audioMeta.mimeType
            : 'audio/mpeg';
        const parts: string[] = [];
        let complete = count > 0;
        for (let i = 0; i < count; i++) {
          const chunkDoc = docs.get(`audio_${i}`);
          if (chunkDoc && typeof chunkDoc.data === 'string') {
            parts.push(chunkDoc.data);
          } else {
            complete = false;
            break;
          }
        }
        if (complete) {
          const joined = parts.join('');
          const sig = `chunks::${joined.length}::${joined.slice(0, 32)}`;
          if (sig !== lastAudioSignature) {
            if (activeAudioBlobUrl) {
              URL.revokeObjectURL(activeAudioBlobUrl);
            }
            activeAudioBlobUrl = base64ToBlobUrl(joined, mimeType);
            lastAudioSignature = sig;
          }
          music = {
            mode: 'upload',
            url: activeAudioBlobUrl,
            name: typeof audioMeta.name === 'string' && audioMeta.name ? audioMeta.name : 'موزیک آپلودشده',
            mimeType,
          };
        }
      } else {
        if (activeAudioBlobUrl) {
          URL.revokeObjectURL(activeAudioBlobUrl);
          activeAudioBlobUrl = null;
        }
        lastAudioSignature = 'default';
      }

      // 2. Assemble custom uploaded fonts
      const fonts: UploadedFontItem[] = [];
      for (const [id, data] of docs.entries()) {
        if (data.kind !== 'font_meta') continue;
        const count = typeof data.chunkCount === 'number' ? data.chunkCount : 0;
        const family = typeof data.family === 'string' ? data.family : '';
        const name = typeof data.name === 'string' ? data.name : family;
        const mimeType = typeof data.mimeType === 'string' ? data.mimeType : 'font/woff2';
        if (!family || count < 1) continue;

        const parts: string[] = [];
        let complete = true;
        for (let i = 0; i < count; i++) {
          const c = docs.get(`${id}_c${i}`);
          if (c && typeof c.data === 'string') {
            parts.push(c.data);
          } else {
            complete = false;
            break;
          }
        }
        if (complete) {
          const item: UploadedFontItem = {
            id,
            name,
            family,
            mimeType,
            dataBase64: parts.join(''),
          };
          fonts.push(item);
          void registerCustomFontFace(item);
        }
      }

      onUpdate({ music, fonts });
    },
    () => {
      // Fall back cleanly to default audio and built-in fonts if offline
      onUpdate({
        music: {
          mode: 'default',
          url: null,
          name: 'ملودی رمانتیک پیش‌فرض',
          mimeType: '',
        },
        fonts: [],
      });
    }
  );

  return () => {
    unsub();
    if (activeAudioBlobUrl) {
      URL.revokeObjectURL(activeAudioBlobUrl);
      activeAudioBlobUrl = null;
    }
  };
}

/**
 * Uploads an audio file (MP3/OGG/WAV/M4A up to 4MB) chunked into Firestore media docs.
 */
export async function uploadCustomMusicFile(
  file: File,
  uid: string,
  onProgress?: (pct: number) => void
): Promise<void> {
  if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|aac)$/i.test(file.name)) {
    throw new Error('لطفاً یک فایل صوتی معتبر (MP3، M4A، OGG یا WAV) انتخاب کنید.');
  }
  if (file.size > MAX_AUDIO_BYTES) {
    throw new Error('حجم فایل موزیک نباید بیشتر از ۴ مگابایت باشد.');
  }

  const buffer = await file.arrayBuffer();
  const base64 = arrayBufferToBase64(buffer);
  const chunks: string[] = [];
  for (let i = 0; i < base64.length; i += CHUNK_SIZE) {
    chunks.push(base64.slice(i, i + CHUNK_SIZE));
  }
  if (chunks.length > 10) {
    throw new Error('حجم فایل موزیک بیش از حد مجاز است.');
  }

  try {
    for (let i = 0; i < chunks.length; i++) {
      await setDoc(doc(db, 'invitations', 'main', 'media', `audio_${i}`), {
        kind: 'audio_chunk',
        index: i,
        data: chunks[i],
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      onProgress?.(Math.round(((i + 1) / (chunks.length + 1)) * 100));
    }

    await setDoc(doc(db, 'invitations', 'main', 'media', 'audio_meta'), {
      kind: 'audio_meta',
      mode: 'chunks',
      name: file.name.slice(0, 120),
      mimeType: file.type || 'audio/mpeg',
      chunkCount: chunks.length,
      url: '',
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
    onProgress?.(100);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${MEDIA_COLLECTION_PATH}/audio_meta`);
  }
}

/**
 * Saves a direct HTTPS audio URL as the custom background music.
 */
export async function saveCustomMusicUrl(url: string, uid: string): Promise<void> {
  const trimmed = url.trim();
  if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://')) {
    throw new Error('لینک موزیک باید با https:// شروع شود.');
  }
  try {
    await setDoc(doc(db, 'invitations', 'main', 'media', 'audio_meta'), {
      kind: 'audio_meta',
      mode: 'url',
      url: trimmed.slice(0, 1900),
      name: trimmed.split('/').pop()?.split('?')[0]?.slice(0, 100) || 'لینک صوتی سفارشی',
      mimeType: 'audio/mpeg',
      chunkCount: 0,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${MEDIA_COLLECTION_PATH}/audio_meta`);
  }
}

/**
 * Resets background music back to the built-in romantic melody.
 */
export async function resetCustomMusic(uid: string): Promise<void> {
  try {
    await setDoc(doc(db, 'invitations', 'main', 'media', 'audio_meta'), {
      kind: 'audio_meta',
      mode: 'default',
      url: '',
      name: 'ملودی رمانتیک پیش‌فرض',
      mimeType: '',
      chunkCount: 0,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${MEDIA_COLLECTION_PATH}/audio_meta`);
  }
}

/**
 * Uploads a custom webfont file (.woff2, .woff, .ttf, .otf up to 1.5MB) to Firestore media.
 */
export async function uploadCustomFontFile(
  file: File,
  displayName: string,
  uid: string
): Promise<UploadedFontItem> {
  if (!/\.(woff2|woff|ttf|otf)$/i.test(file.name)) {
    throw new Error('فرمت فونت باید WOFF2، WOFF، TTF یا OTF باشد.');
  }
  if (file.size > MAX_FONT_BYTES) {
    throw new Error('حجم فایل فونت نباید بیشتر از ۱.۵ مگابایت باشد.');
  }

  const buffer = await file.arrayBuffer();
  const base64 = arrayBufferToBase64(buffer);
  const chunks: string[] = [];
  for (let i = 0; i < base64.length; i += CHUNK_SIZE) {
    chunks.push(base64.slice(i, i + CHUNK_SIZE));
  }

  const id = `font_${Date.now().toString(36)}`;
  const family = `WeddingCustom_${id}`;
  const cleanName = (displayName.trim() || file.name.replace(/\.(woff2|woff|ttf|otf)$/i, '')).slice(
    0,
    80
  );
  const mimeType = file.type || 'font/woff2';

  try {
    for (let i = 0; i < chunks.length; i++) {
      await setDoc(doc(db, 'invitations', 'main', 'media', `${id}_c${i}`), {
        kind: 'font_chunk',
        index: i,
        data: chunks[i],
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    }

    await setDoc(doc(db, 'invitations', 'main', 'media', id), {
      kind: 'font_meta',
      name: cleanName,
      family,
      mimeType,
      chunkCount: chunks.length,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });

    const item: UploadedFontItem = {
      id,
      name: cleanName,
      family,
      mimeType,
      dataBase64: base64,
    };
    await registerCustomFontFace(item);
    return item;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${MEDIA_COLLECTION_PATH}/${id}`);
  }
}

/**
 * Deletes an uploaded custom font metadata doc and its chunks.
 */
export async function deleteCustomFont(fontId: string, maxChunks = 4): Promise<void> {
  try {
    await deleteDoc(doc(db, 'invitations', 'main', 'media', fontId));
    await Promise.all(
      Array.from({ length: maxChunks }, (_, i) =>
        deleteDoc(doc(db, 'invitations', 'main', 'media', `${fontId}_c${i}`)).catch(() => {})
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${MEDIA_COLLECTION_PATH}/${fontId}`);
  }
}

/**
 * Reads all raw custom music & font documents from `/invitations/main/media` for JSON backup export.
 */
export async function exportRawMediaSnapshot(): Promise<{
  music: BackupMusicRecord;
  fonts: BackupFontRecord[];
}> {
  try {
    const snap = await getDocs(collection(db, 'invitations', 'main', 'media'));
    const docs = new Map<string, Record<string, unknown>>();
    snap.forEach((d) => docs.set(d.id, d.data()));

    let music: BackupMusicRecord = {
      mode: 'default',
      name: 'ملودی رمانتیک پیش‌فرض',
      mimeType: '',
      url: '',
    };

    const audioMeta = docs.get('audio_meta');
    if (audioMeta && audioMeta.mode === 'url' && typeof audioMeta.url === 'string' && audioMeta.url) {
      music = {
        mode: 'url',
        name: typeof audioMeta.name === 'string' && audioMeta.name ? audioMeta.name : 'لینک صوتی سفارشی',
        mimeType: typeof audioMeta.mimeType === 'string' ? audioMeta.mimeType : 'audio/mpeg',
        url: audioMeta.url,
      };
    } else if (audioMeta && audioMeta.mode === 'chunks') {
      const count = typeof audioMeta.chunkCount === 'number' ? audioMeta.chunkCount : 0;
      const parts: string[] = [];
      let complete = count > 0;
      for (let i = 0; i < count; i++) {
        const c = docs.get(`audio_${i}`);
        if (c && typeof c.data === 'string') {
          parts.push(c.data);
        } else {
          complete = false;
          break;
        }
      }
      if (complete) {
        music = {
          mode: 'upload',
          name: typeof audioMeta.name === 'string' && audioMeta.name ? audioMeta.name : 'موزیک آپلودشده',
          mimeType: typeof audioMeta.mimeType === 'string' ? audioMeta.mimeType : 'audio/mpeg',
          url: '',
          dataBase64: parts.join(''),
        };
      }
    }

    const fonts: BackupFontRecord[] = [];
    for (const [id, data] of docs.entries()) {
      if (data.kind !== 'font_meta') continue;
      const count = typeof data.chunkCount === 'number' ? data.chunkCount : 0;
      const family = typeof data.family === 'string' ? data.family : '';
      const name = typeof data.name === 'string' ? data.name : family;
      const mimeType = typeof data.mimeType === 'string' ? data.mimeType : 'font/woff2';
      if (!family || count < 1) continue;

      const parts: string[] = [];
      let complete = true;
      for (let i = 0; i < count; i++) {
        const c = docs.get(`${id}_c${i}`);
        if (c && typeof c.data === 'string') {
          parts.push(c.data);
        } else {
          complete = false;
          break;
        }
      }
      if (complete) {
        fonts.push({ id, name, family, mimeType, dataBase64: parts.join('') });
      }
    }

    return { music, fonts };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, MEDIA_COLLECTION_PATH);
  }
}

/**
 * Restores custom music & uploaded fonts from a parsed JSON backup into Firestore media docs.
 */
export async function restoreBackupMedia(
  media: { music: BackupMusicRecord; fonts: BackupFontRecord[] },
  uid: string
): Promise<void> {
  // 1. Restore background music
  if (media.music.mode === 'url' && media.music.url) {
    await saveCustomMusicUrl(media.music.url, uid);
  } else if (media.music.mode === 'upload' && media.music.dataBase64) {
    const chunks: string[] = [];
    for (let i = 0; i < media.music.dataBase64.length; i += CHUNK_SIZE) {
      chunks.push(media.music.dataBase64.slice(i, i + CHUNK_SIZE));
    }
    if (chunks.length > 0 && chunks.length <= 10) {
      for (let i = 0; i < chunks.length; i++) {
        await setDoc(doc(db, 'invitations', 'main', 'media', `audio_${i}`), {
          kind: 'audio_chunk',
          index: i,
          data: chunks[i],
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      }
      await setDoc(doc(db, 'invitations', 'main', 'media', 'audio_meta'), {
        kind: 'audio_meta',
        mode: 'chunks',
        name: media.music.name.slice(0, 120),
        mimeType: media.music.mimeType || 'audio/mpeg',
        chunkCount: chunks.length,
        url: '',
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    }
  } else {
    await resetCustomMusic(uid);
  }

  // 2. Restore custom uploaded fonts
  for (const font of media.fonts) {
    const chunks: string[] = [];
    for (let i = 0; i < font.dataBase64.length; i += CHUNK_SIZE) {
      chunks.push(font.dataBase64.slice(i, i + CHUNK_SIZE));
    }
    if (chunks.length === 0 || chunks.length > 6) continue;
    for (let i = 0; i < chunks.length; i++) {
      await setDoc(doc(db, 'invitations', 'main', 'media', `${font.id}_c${i}`), {
        kind: 'font_chunk',
        index: i,
        data: chunks[i],
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    }
    await setDoc(doc(db, 'invitations', 'main', 'media', font.id), {
      kind: 'font_meta',
      name: font.name.slice(0, 80),
      family: font.family.slice(0, 80),
      mimeType: font.mimeType || 'font/woff2',
      chunkCount: chunks.length,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
    await registerCustomFontFace(font);
  }
}
