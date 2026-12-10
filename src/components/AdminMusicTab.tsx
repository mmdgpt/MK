import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  Check,
  Link2,
  Loader2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  CustomMusicState,
  resetCustomMusic,
  saveCustomMusicUrl,
  uploadCustomMusicFile,
} from '../lib/mediaStore';
import { AmbientWeddingAudio } from '../utils/ambientAudio';
import { toPersianDigits } from '../utils/countdown';

interface AdminMusicTabProps {
  music: CustomMusicState;
  uid: string;
}

export function AdminMusicTab({ music, uid }: AdminMusicTabProps) {
  const [urlInput, setUrlInput] = useState(music.mode === 'url' ? music.url || '' : '');
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [savingUrl, setSavingUrl] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewAudioRef = useRef<AmbientWeddingAudio | null>(null);

  useEffect(() => {
    if (music.mode === 'url' && music.url) {
      setUrlInput(music.url);
    }
  }, [music.mode, music.url]);

  useEffect(() => {
    const engine = new AmbientWeddingAudio();
    previewAudioRef.current = engine;
    return () => {
      engine.dispose();
      previewAudioRef.current = null;
    };
  }, []);

  useEffect(() => {
    previewAudioRef.current?.setCustomAudioSource(music.url);
  }, [music.url]);

  const handleTogglePreview = async () => {
    const engine = previewAudioRef.current;
    if (!engine) return;
    if (isPreviewPlaying) {
      engine.pause();
      setIsPreviewPlaying(false);
    } else {
      await engine.play();
      setIsPreviewPlaying(true);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setUploadPct(8);
    setFeedback(null);
    try {
      await uploadCustomMusicFile(file, uid, (pct) => setUploadPct(pct));
      setFeedback({
        type: 'success',
        text: `موزیک «${file.name}» با موفقیت ذخیره و روی کارت دعوت فعال شد.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'آپلود موزیک انجام نشد. لطفاً فرمت و حجم فایل را بررسی کنید.',
      });
    } finally {
      setUploading(false);
      setUploadPct(0);
    }
  };

  const handleSaveUrl = async (e: FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim() || savingUrl) return;
    setSavingUrl(true);
    setFeedback(null);
    try {
      await saveCustomMusicUrl(urlInput, uid);
      setFeedback({
        type: 'success',
        text: 'لینک موزیک پس‌زمینه با موفقیت ذخیره و روی کارت دعوت فعال شد.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'ثبت لینک موزیک انجام نشد.',
      });
    } finally {
      setSavingUrl(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    setFeedback(null);
    try {
      await resetCustomMusic(uid);
      setUrlInput('');
      setFeedback({
        type: 'success',
        text: 'موزیک پس‌زمینه به ملودی رمانتیک پیش‌فرض بازگردانی شد.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'بازگردانی موزیک پیش‌فرض انجام نشد.',
      });
    } finally {
      setResetting(false);
    }
  };

  const modeLabel =
    music.mode === 'upload'
      ? 'فایل آپلودشده'
      : music.mode === 'url'
      ? 'لینک صوتی مستقیم'
      : 'ملودی پیش‌فرض سیستم';

  return (
    <div data-testid="admin-music-tab" className="mx-auto max-w-[780px] space-y-5">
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

      {/* Active Music Status & Preview */}
      <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#eadfc9] bg-[#fbf7ee] text-[#9a7b3e]">
              <Music className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[15.5px] font-bold text-[#2b2622]">موزیک فعلی کارت دعوت</h2>
                <span className="rounded-md bg-[#f5f1ea] px-2 py-0.5 text-[11px] font-semibold text-[#6e6459]">
                  {modeLabel}
                </span>
              </div>
              <p className="mt-1 truncate text-[13.5px] font-medium text-[#5e564e]">{music.name}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleTogglePreview()}
              data-testid="admin-music-preview-btn"
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#9a7b3e] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#866933]"
            >
              {isPreviewPlaying ? (
                <>
                  <Pause className="h-4 w-4" />
                  <span>توقف پیش‌نمایش</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>پخش پیش‌نمایش</span>
                </>
              )}
            </button>

            {music.mode !== 'default' && (
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleReset()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#dfd8ce] bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#5b534b] hover:bg-[#f6f3ee] disabled:opacity-60"
              >
                {resetting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                <span>بازگشت به پیش‌فرض</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Upload Audio File */}
      <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
        <h3 className="text-[15px] font-bold text-[#2b2622]">آپلود فایل موزیک (MP3 / M4A / OGG)</h3>
        <p className="mt-1 text-[12.5px] leading-relaxed text-[#7c746b]">
          فایل صوتی دلخواه خود را تا حجم ۴ مگابایت انتخاب کنید. پس از آپلود، موزیک بلافاصله در
          دیتابیس ذخیره شده و با باز شدن پاکت برای مهمانان پخش می‌شود.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".mp3,.m4a,.ogg,.wav,.aac,audio/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="mt-4 flex flex-col items-start gap-3">
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            data-testid="upload-custom-music-btn"
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#9a7b3e] bg-[#fbf7ee] px-4 py-2.5 text-[13.5px] font-semibold text-[#7b602d] transition-colors hover:bg-[#f5ecd9] disabled:cursor-wait disabled:opacity-70"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>در حال آپلود ({toPersianDigits(uploadPct)}٪)...</span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                <span>انتخاب و آپلود فایل صوتی</span>
              </>
            )}
          </button>

          {uploading && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#efeae2]">
              <div
                style={{ width: `${uploadPct}%` }}
                className="h-full rounded-full bg-[#9a7b3e] transition-all duration-300"
              />
            </div>
          )}
        </div>
      </section>

      {/* Direct Audio URL */}
      <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
        <h3 className="text-[15px] font-bold text-[#2b2622]">یا جای‌گذاری لینک مستقیم فایل صوتی</h3>
        <p className="mt-1 text-[12.5px] leading-relaxed text-[#7c746b]">
          اگر فایل موزیک شما با حجم بالاتر روی هاست یا فضای ابری قرار دارد، لینک مستقیم MP3 آن را
          وارد کنید.
        </p>

        <form onSubmit={handleSaveUrl} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c9389]" />
            <input
              type="url"
              dir="ltr"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/wedding-music.mp3"
              className="w-full rounded-lg border border-[#dfd8ce] bg-white py-2.5 pl-9 pr-3.5 text-[13.5px] text-[#2e2925] placeholder:text-[#a69e94] focus:border-[#9a7b3e] focus:outline-none focus:ring-2 focus:ring-[#9a7b3e]/15"
            />
          </div>
          <button
            type="submit"
            disabled={savingUrl || !urlInput.trim()}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#2f2a26] px-5 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#433d37] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {savingUrl && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>ثبت لینک موزیک</span>
          </button>
        </form>
      </section>
    </div>
  );
}
