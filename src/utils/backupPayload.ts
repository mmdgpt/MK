import { WeddingEventConfig } from '../data/weddingConfig';
import { mergeInvitationWithDefaults } from './invitationSanitizer';

export interface BackupFontRecord {
  id: string;
  name: string;
  family: string;
  mimeType: string;
  dataBase64: string;
}

export interface BackupMusicRecord {
  mode: 'default' | 'url' | 'upload';
  name: string;
  mimeType: string;
  url: string;
  dataBase64?: string;
}

export interface BackupRsvpRecord {
  id: string;
  guestName: string;
  attendance: 'yes' | 'no';
  memorialMessage: string;
  submittedTimeLabel: string;
  createdAtMs: number | null;
}

export interface WeddingBackupPayload {
  schema: 'wedding-invitation-backup';
  version: 1;
  exportedAtIso: string;
  config: WeddingEventConfig;
  rsvps: BackupRsvpRecord[];
  media: {
    music: BackupMusicRecord;
    fonts: BackupFontRecord[];
  };
}

export type ParsedBackupResult =
  | { ok: true; payload: WeddingBackupPayload }
  | { ok: false; error: string };

const DEFAULT_BACKUP_MUSIC: BackupMusicRecord = {
  mode: 'default',
  name: 'ملودی رمانتیک پیش‌فرض',
  mimeType: '',
  url: '',
};

/**
 * Builds a structured, versioned JSON backup object of the wedding invitation.
 */
export function buildBackupPayload(params: {
  config: WeddingEventConfig;
  rsvps: BackupRsvpRecord[];
  music?: BackupMusicRecord;
  fonts?: BackupFontRecord[];
  exportedAt?: Date;
}): WeddingBackupPayload {
  const now = params.exportedAt ?? new Date();
  return {
    schema: 'wedding-invitation-backup',
    version: 1,
    exportedAtIso: now.toISOString(),
    config: structuredClone(params.config),
    rsvps: params.rsvps.map((r) => ({ ...r })),
    media: {
      music: params.music ? { ...params.music } : { ...DEFAULT_BACKUP_MUSIC },
      fonts: (params.fonts ?? []).map((f) => ({ ...f })),
    },
  };
}

/**
 * Parses and validates an imported JSON backup string, normalizing & sanitizing the config
 * and media entries so corrupted or partial files never break the invitation.
 */
export function parseBackupPayload(rawJson: string): ParsedBackupResult {
  if (!rawJson || !rawJson.trim()) {
    return { ok: false, error: 'فایل انتخاب‌شده خالی است.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'فرمت فایل JSON معتبر نیست.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'ساختار فایل پشتیبان معتبر نیست.' };
  }

  const root = parsed as Record<string, unknown>;
  if (root.schema !== 'wedding-invitation-backup' || root.version !== 1) {
    return {
      ok: false,
      error: 'این فایل متعلق به سیستم پشتیبان‌گیری این کارت دعوت نیست.',
    };
  }

  if (!root.config || typeof root.config !== 'object' || Array.isArray(root.config)) {
    return { ok: false, error: 'بخش تنظیمات کارت در فایل پشتیبان یافت نشد.' };
  }

  // Support both client WeddingEventConfig (`persianBack`/`englishFront`) and Firestore raw keys
  const rawConfig = root.config as Record<string, unknown>;
  const normalizedForMerge: Record<string, unknown> = {
    ...rawConfig,
    persianFront: rawConfig.persianFront ?? rawConfig.persianBack,
    englishBack: rawConfig.englishBack ?? rawConfig.englishFront,
  };
  const safeConfig = mergeInvitationWithDefaults(normalizedForMerge);

  // Sanitize optional RSVPs list (read-only metadata in preview)
  const rawRsvps = Array.isArray(root.rsvps) ? root.rsvps : [];
  const safeRsvps: BackupRsvpRecord[] = rawRsvps
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `rsvp_${idx}`,
      guestName: typeof item.guestName === 'string' ? item.guestName.slice(0, 120) : '',
      attendance: item.attendance === 'no' ? 'no' : 'yes',
      memorialMessage:
        typeof item.memorialMessage === 'string' ? item.memorialMessage.slice(0, 1000) : '',
      submittedTimeLabel:
        typeof item.submittedTimeLabel === 'string' ? item.submittedTimeLabel.slice(0, 40) : '',
      createdAtMs: typeof item.createdAtMs === 'number' && Number.isFinite(item.createdAtMs)
        ? item.createdAtMs
        : null,
    }));

  // Sanitize optional media block (music & uploaded fonts)
  const rawMedia =
    root.media && typeof root.media === 'object' ? (root.media as Record<string, unknown>) : {};

  let safeMusic: BackupMusicRecord = { ...DEFAULT_BACKUP_MUSIC };
  if (rawMedia.music && typeof rawMedia.music === 'object') {
    const m = rawMedia.music as Record<string, unknown>;
    const mode = m.mode === 'url' || m.mode === 'upload' ? m.mode : 'default';
    const url = typeof m.url === 'string' ? m.url.trim().slice(0, 1900) : '';
    const dataBase64 = typeof m.dataBase64 === 'string' ? m.dataBase64 : undefined;
    if (mode === 'url' && (url.startsWith('https://') || url.startsWith('http://'))) {
      safeMusic = {
        mode: 'url',
        name: typeof m.name === 'string' && m.name ? m.name.slice(0, 120) : 'لینک صوتی سفارشی',
        mimeType: typeof m.mimeType === 'string' ? m.mimeType.slice(0, 80) : 'audio/mpeg',
        url,
      };
    } else if (mode === 'upload' && dataBase64 && dataBase64.length > 0) {
      safeMusic = {
        mode: 'upload',
        name: typeof m.name === 'string' && m.name ? m.name.slice(0, 120) : 'موزیک آپلودشده',
        mimeType: typeof m.mimeType === 'string' && m.mimeType ? m.mimeType.slice(0, 80) : 'audio/mpeg',
        url: '',
        dataBase64,
      };
    }
  }

  const rawFonts = Array.isArray(rawMedia.fonts) ? rawMedia.fonts : [];
  const safeFonts: BackupFontRecord[] = rawFonts
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
    .filter(
      (f) =>
        typeof f.id === 'string' &&
        /^[a-zA-Z0-9_-]{1,64}$/.test(f.id) &&
        typeof f.family === 'string' &&
        f.family.trim().length > 0 &&
        typeof f.dataBase64 === 'string' &&
        f.dataBase64.length > 0
    )
    .map((f) => ({
      id: (f.id as string).slice(0, 64),
      name: typeof f.name === 'string' && f.name ? f.name.slice(0, 80) : (f.id as string),
      family: (f.family as string).slice(0, 80),
      mimeType: typeof f.mimeType === 'string' && f.mimeType ? f.mimeType.slice(0, 80) : 'font/woff2',
      dataBase64: f.dataBase64 as string,
    }));

  const exportedAtIso =
    typeof root.exportedAtIso === 'string' && root.exportedAtIso
      ? root.exportedAtIso
      : new Date().toISOString();

  return {
    ok: true,
    payload: {
      schema: 'wedding-invitation-backup',
      version: 1,
      exportedAtIso,
      config: safeConfig,
      rsvps: safeRsvps,
      media: {
        music: safeMusic,
        fonts: safeFonts,
      },
    },
  };
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return /[",\r\n]/.test(safe) ? `"${safe}"` : safe;
}

/**
 * Serializes guest RSVPs into a UTF-8 BOM CSV string ready for Persian display in Excel / Sheets.
 */
export function buildRsvpsCsv(rsvps: BackupRsvpRecord[]): string {
  const header = ['نام مهمان', 'وضعیت حضور', 'پیام یادبود', 'زمان ثبت'].join(',');
  const rows = rsvps.map((r) => {
    const attendanceLabel = r.attendance === 'yes' ? 'شرکت می‌کند' : 'شرکت نمی‌کند';
    const timeLabel = r.createdAtMs
      ? new Date(r.createdAtMs).toISOString().replace('T', ' ').slice(0, 16)
      : r.submittedTimeLabel;
    return [
      escapeCsvCell(r.guestName),
      escapeCsvCell(attendanceLabel),
      escapeCsvCell(r.memorialMessage),
      escapeCsvCell(timeLabel),
    ].join(',');
  });
  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}

/**
 * Generates a neat date-stamped backup filename.
 */
export function formatBackupFilename(
  prefix: string,
  ext: 'json' | 'csv',
  now: Date = new Date()
): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(
    now.getHours()
  )}-${pad(now.getMinutes())}`;
  return `${prefix}-${stamp}.${ext}`;
}
