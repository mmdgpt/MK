import { ChangeEvent, useRef, useState } from 'react';
import {
  Check,
  Database,
  Download,
  FileSpreadsheet,
  HardDriveUpload,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { WeddingEventConfig } from '../data/weddingConfig';
import { fetchAdminRsvps } from '../lib/invitationStore';
import {
  CustomMusicState,
  exportRawMediaSnapshot,
  restoreBackupMedia,
} from '../lib/mediaStore';
import {
  buildBackupPayload,
  buildRsvpsCsv,
  formatBackupFilename,
  parseBackupPayload,
  WeddingBackupPayload,
} from '../utils/backupPayload';
import { toPersianDigits } from '../utils/countdown';
import { UploadedFontItem } from '../utils/customFonts';

interface AdminBackupTabProps {
  draft: WeddingEventConfig;
  music: CustomMusicState;
  customFonts: UploadedFontItem[];
  uid: string;
  onRestoreConfig: (restoredConfig: WeddingEventConfig) => Promise<void>;
}

function triggerBlobDownload(content: string, mimeType: string, filename: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2500);
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${toPersianDigits(bytes)} بایت`;
  if (bytes < 1024 * 1024) return `${toPersianDigits(Math.round(bytes / 1024))} کیلوبایت`;
  return `${toPersianDigits((bytes / (1024 * 1024)).toFixed(2))} مگابایت`;
}

export function AdminBackupTab({
  draft,
  music,
  customFonts,
  uid,
  onRestoreConfig,
}: AdminBackupTabProps) {
  const [includeMedia, setIncludeMedia] = useState(true);
  const [includeRsvps, setIncludeRsvps] = useState(true);
  const [exportingJson, setExportingJson] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Restore state
  const [pendingBackup, setPendingBackup] = useState<WeddingBackupPayload | null>(null);
  const [pendingFilename, setPendingFilename] = useState('');
  const [restoreMediaToo, setRestoreMediaToo] = useState(true);
  const [restoring, setRestoring] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDownloadJsonBackup = async () => {
    setExportingJson(true);
    setFeedback(null);
    try {
      const [rsvps, rawMedia] = await Promise.all([
        includeRsvps ? fetchAdminRsvps(500) : Promise.resolve([]),
        includeMedia
          ? exportRawMediaSnapshot()
          : Promise.resolve({
              music: {
                mode: 'default' as const,
                name: 'ملودی رمانتیک پیش‌فرض',
                mimeType: '',
                url: '',
              },
              fonts: [],
            }),
      ]);

      const payload = buildBackupPayload({
        config: draft,
        rsvps,
        music: rawMedia.music,
        fonts: rawMedia.fonts,
      });

      const serialized = JSON.stringify(payload, null, 2);
      const filename = formatBackupFilename('wedding-backup', 'json');
      triggerBlobDownload(serialized, 'application/json;charset=utf-8', filename);

      setFeedback({
        type: 'success',
        text: `فایل پشتیبان با موفقیت دانلود شد (${formatByteSize(
          new Blob([serialized]).size
        )} — شامل ${toPersianDigits(rsvps.length)} پاسخ مهمان و ${toPersianDigits(
          rawMedia.fonts.length
        )} فونت اختصاصی).`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'تهیه فایل پشتیبان انجام نشد. لطفاً اتصال اینترنت را بررسی کرده و دوباره تلاش کنید.',
      });
    } finally {
      setExportingJson(false);
    }
  };

  const handleDownloadRsvpsCsv = async () => {
    setExportingCsv(true);
    setFeedback(null);
    try {
      const rsvps = await fetchAdminRsvps(500);
      const csv = buildRsvpsCsv(rsvps);
      const filename = formatBackupFilename('wedding-rsvps', 'csv');
      triggerBlobDownload(csv, 'text/csv;charset=utf-8', filename);
      setFeedback({
        type: 'success',
        text: `فایل اکسل پاسخ مهمانان با ${toPersianDigits(rsvps.length)} رکورد دانلود شد.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'دریافت لیست پاسخ مهمانان برای خروجی اکسل انجام نشد.',
      });
    } finally {
      setExportingCsv(false);
    }
  };

  const handleSelectBackupFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFeedback(null);
    try {
      const text = await file.text();
      const parsed = parseBackupPayload(text);
      if (!parsed.ok) {
        setPendingBackup(null);
        setFeedback({ type: 'error', text: parsed.error });
        return;
      }
      setPendingBackup(parsed.payload);
      setPendingFilename(file.name);
      setRestoreMediaToo(
        parsed.payload.media.fonts.length > 0 || parsed.payload.media.music.mode !== 'default'
      );
    } catch {
      setFeedback({ type: 'error', text: 'خواندن فایل انتخاب‌شده امکان‌پذیر نبود.' });
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup || restoring) return;
    setRestoring(true);
    setFeedback(null);
    try {
      await onRestoreConfig(pendingBackup.config);
      if (restoreMediaToo) {
        await restoreBackupMedia(pendingBackup.media, uid);
      }
      setPendingBackup(null);
      setPendingFilename('');
      setFeedback({
        type: 'success',
        text: 'اطلاعات فایل پشتیبان با موفقیت بازیابی و روی دعوت‌نامه ذخیره و منتشر شد.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'بازیابی اطلاعات کامل انجام نشد. لطفاً دوباره تلاش کنید.',
      });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div data-testid="admin-backup-tab" className="mx-auto max-w-[820px] space-y-5">
      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-[13px] font-medium ${
            feedback.type === 'success'
              ? 'border-[#c8dfc9] bg-[#f1f8f1] text-[#2e5831]'
              : 'border-[#efd0d0] bg-[#fdf4f4] text-[#a33838]'
          }`}
        >
          {feedback.type === 'success' && <Check className="h-4 w-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* 1. Full JSON Backup Export */}
      <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#eadfc9] bg-[#fbf7ee] text-[#9a7b3e]">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[15.5px] font-bold text-[#2b2622]">
              پشتیبان‌گیری کامل از اطلاعات کارت دعوت (JSON)
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#7c746b]">
              یک نسخه کامل از تمام متن‌های فارسی و انگلیسی، رنگ‌ها، تصاویر پس‌زمینه، چیدمان متن‌ها،
              فونت‌های آپلودشده، موزیک پس‌زمینه و لیست پاسخ مهمانان دریافت و روی دستگاه خود ذخیره
              کنید.
            </p>
          </div>
        </div>

        {/* Summary pills */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="rounded-lg border border-[#ece6dd] bg-[#faf9f7] px-3.5 py-2.5 text-[12px]">
            <span className="block text-[#847c73]">عنوان فعلی کارت</span>
            <span className="mt-0.5 block truncate font-bold text-[#2b2622]">
              {draft.persianBack.coupleNames}
            </span>
          </div>
          <div className="rounded-lg border border-[#ece6dd] bg-[#faf9f7] px-3.5 py-2.5 text-[12px]">
            <span className="block text-[#847c73]">فونت‌های اختصاصی</span>
            <span className="mt-0.5 block font-bold text-[#2b2622] tabular-nums">
              {toPersianDigits(customFonts.length)} فونت
            </span>
          </div>
          <div className="rounded-lg border border-[#ece6dd] bg-[#faf9f7] px-3.5 py-2.5 text-[12px]">
            <span className="block text-[#847c73]">موزیک پس‌زمینه</span>
            <span className="mt-0.5 block truncate font-bold text-[#2b2622]">{music.name}</span>
          </div>
        </div>

        {/* Export options */}
        <div className="mt-4 flex flex-wrap gap-5 border-t border-[#f0ece5] pt-4 text-[13px] text-[#474039]">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={includeMedia}
              onChange={(e) => setIncludeMedia(e.target.checked)}
              className="h-4 w-4 accent-[#9a7b3e]"
            />
            <span>شامل موزیک و فونت‌های آپلودشده</span>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={includeRsvps}
              onChange={(e) => setIncludeRsvps(e.target.checked)}
              className="h-4 w-4 accent-[#9a7b3e]"
            />
            <span>شامل آرشیو پاسخ مهمانان</span>
          </label>
        </div>

        <div className="mt-5">
          <button
            type="button"
            disabled={exportingJson}
            onClick={() => void handleDownloadJsonBackup()}
            data-testid="download-full-backup-btn"
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#9a7b3e] px-5 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#866933] disabled:cursor-wait disabled:opacity-70"
          >
            {exportingJson ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>در حال آماده‌سازی فایل پشتیبان...</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>دانلود فایل پشتیبان کامل (JSON)</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* 2. Excel / CSV Export for Guest RSVPs */}
      <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#d6e4d7] bg-[#f3f9f3] text-[#3d6b40]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-[#2b2622]">
                خروجی اکسل لیست پاسخ مهمانان (CSV)
              </h3>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#7c746b]">
                دانلود جدول نام مهمانان، وضعیت حضور و پیام‌های یادبود با پشتیبانی کامل از حروف فارسی
                در اکسل.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={exportingCsv}
            onClick={() => void handleDownloadRsvpsCsv()}
            data-testid="download-rsvp-csv-btn"
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#dfd8ce] bg-[#faf8f4] px-4 py-2.5 text-[13px] font-semibold text-[#3f3831] transition-colors hover:border-[#9a7b3e] hover:bg-[#fbf7ee] hover:text-[#7b602d] disabled:opacity-60"
          >
            {exportingCsv ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>دانلود جدول اکسل</span>
          </button>
        </div>
      </section>

      {/* 3. Restore Backup JSON */}
      <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#e4ded4] bg-[#f8f6f2] text-[#5c5349]">
            <HardDriveUpload className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-[15px] font-bold text-[#2b2622]">
              بازیابی اطلاعات از فایل پشتیبان
            </h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#7c746b]">
              فایل JSON پشتیبان قبلی خود را انتخاب کنید تا پیش‌نمایش آن بررسی شده و سپس روی
              دعوت‌نامه بازگردانی شود.
            </p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleSelectBackupFile}
          className="hidden"
        />

        <div className="mt-4">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            data-testid="select-restore-backup-btn"
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#dfd8ce] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#4a433c] transition-colors hover:bg-[#f6f3ee]"
          >
            <HardDriveUpload className="h-4 w-4 text-[#9a7b3e]" />
            <span>انتخاب فایل پشتیبان (JSON)</span>
          </button>
        </div>

        {/* Parsed Backup Preview & 2-step Confirmation */}
        {pendingBackup && (
          <div
            data-testid="restore-preview-card"
            className="mt-4 rounded-xl border border-[#e6d5b2] bg-[#fdfaf2] p-4"
          >
            <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#6e521e]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>فایل پشتیبان معتبر است — آماده بازیابی</span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 text-[12.5px] text-[#544c43] sm:grid-cols-2">
              <div>
                <span className="text-[#857c72]">نام فایل: </span>
                <span dir="ltr" className="font-mono font-semibold">
                  {pendingFilename}
                </span>
              </div>
              <div>
                <span className="text-[#857c72]">نام عروس و داماد: </span>
                <span className="font-bold">{pendingBackup.config.persianBack.coupleNames}</span>
              </div>
              <div>
                <span className="text-[#857c72]">تاریخ پشتیبان: </span>
                <span className="font-semibold">
                  {new Date(pendingBackup.exportedAtIso).toLocaleDateString('fa-IR', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <div>
                <span className="text-[#857c72]">محتویات رسانه: </span>
                <span className="font-semibold">
                  {toPersianDigits(pendingBackup.media.fonts.length)} فونت ·{' '}
                  {pendingBackup.media.music.name}
                </span>
              </div>
            </div>

            <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#4e463e]">
              <input
                type="checkbox"
                checked={restoreMediaToo}
                onChange={(e) => setRestoreMediaToo(e.target.checked)}
                className="h-4 w-4 accent-[#9a7b3e]"
              />
              <span>موزیک پس‌زمینه و فونت‌های داخل این پشتیبان نیز بازیابی شوند</span>
            </label>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={restoring}
                onClick={() => void handleConfirmRestore()}
                data-testid="confirm-restore-backup-btn"
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#9a7b3e] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#866933] disabled:cursor-wait disabled:opacity-70"
              >
                {restoring && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{restoring ? 'در حال بازیابی...' : 'تأیید و بازیابی نهایی'}</span>
              </button>

              <button
                type="button"
                disabled={restoring}
                onClick={() => {
                  setPendingBackup(null);
                  setPendingFilename('');
                }}
                className="cursor-pointer rounded-lg border border-[#dfd8ce] bg-white px-4 py-2 text-[13px] font-medium text-[#5e564d] hover:bg-[#f6f3ee]"
              >
                انصراف
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
