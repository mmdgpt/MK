import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { db, handleFirestoreError, OperationType } from './firebase';
import { BackupFontRecord, BackupMusicRecord } from '../utils/backupPayload';
import { registerCustomFontFace, UploadedFontItem } from '../utils/customFonts';
import { decodeFirestoreRestDocument } from '../utils/firestoreRest';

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

export const EMPTY_MUSIC_STATE: CustomMusicState = {
  mode: 'default',
  url: null,
  name: 'بدون موزیک',
  mimeType: '',
};

export const DEFAULT_LINKED_MUSIC: CustomMusicState = {
  mode: 'url',
  url: 'https://goodmusic.musitraf.com/ai-haydeh-moein/Moein-Jaan-Jaan.mp3',
  name: 'Moein-Jaan-Jaan.mp3',
  mimeType: 'audio/mpeg',
};

function parseMusicFromMeta(audioMeta: Record<string, unknown> | undefined): CustomMusicState {
  if (!audioMeta) {
    return { ...DEFAULT_LINKED_MUSIC };
  }
  if (
    audioMeta.mode === 'url' &&
    typeof audioMeta.url === 'string' &&
    (audioMeta.url.trim().startsWith('https://') || audioMeta.url.trim().startsWith('http://'))
  ) {
    const cleanUrl = audioMeta.url.trim();
    return {
      mode: 'url',
      url: cleanUrl,
      name:
        typeof audioMeta.name === 'string' && audioMeta.name.trim()
          ? audioMeta.name.trim()
          : 'لینک صوتی سفارشی',
      mimeType: typeof audioMeta.mimeType === 'string' ? audioMeta.mimeType : 'audio/mpeg',
    };
  }
  return { ...EMPTY_MUSIC_STATE };
}

async function fetchMusicMetaViaRest(): Promise<CustomMusicState | null> {
  if (typeof fetch === 'undefined') return null;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(
    firebaseConfig.firestoreDatabaseId
  )}/documents/invitations/main/media/audio_meta`;
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const raw = await res.json();
    const decoded = decodeFirestoreRestDocument(raw);
    if (!decoded) return null;
    return parseMusicFromMeta(decoded);
  } catch {
    return null;
  }
}

/**
 * Live-subscribes to `/invitations/main/media`, loading ONLY linked background music (`mode === 'url'`)
 * and custom uploaded fonts. Also runs a fast one-shot REST fetch for `audio_meta` so guests
 * immediately receive the linked music URL on any device or network.
 */
export function subscribeInvitationMedia(
  onUpdate: (bundle: InvitationMediaBundle) => void
): () => void {
  let disposed = false;
  let receivedSnapshot = false;

  void fetchMusicMetaViaRest().then((restMusic) => {
    if (!disposed && !receivedSnapshot && restMusic) {
      onUpdate({ music: restMusic, fonts: [] });
    }
  });

  const unsub = onSnapshot(
    collection(db, 'invitations', 'main', 'media'),
    (snap) => {
      receivedSnapshot = true;
      const docs = new Map<string, Record<string, unknown>>();
      snap.forEach((d) => docs.set(d.id, d.data()));

      // 1. Only activate music when an explicit external URL link is configured
      const music = parseMusicFromMeta(docs.get('audio_meta'));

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
      // Keep saved final linked music if offline before Firestore snapshot arrives
      if (!receivedSnapshot) {
        onUpdate({
          music: { ...DEFAULT_LINKED_MUSIC },
          fonts: [],
        });
      }
    }
  );

  return () => {
    disposed = true;
    unsub();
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
 * Clears background music so the invitation remains completely silent until a link is saved.
 */
export async function resetCustomMusic(uid: string): Promise<void> {
  try {
    await setDoc(doc(db, 'invitations', 'main', 'media', 'audio_meta'), {
      kind: 'audio_meta',
      mode: 'default',
      url: '',
      name: 'بدون موزیک',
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
      name: 'بدون موزیک',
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
