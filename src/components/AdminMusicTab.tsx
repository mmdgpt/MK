import { FormEvent, useEffect, useRef, useState } from 'react';
import { Check, Link2, Loader2, Music, Pause, Play, Trash2 } from 'lucide-react';
import { CustomMusicState, resetCustomMusic, saveCustomMusicUrl } from '../lib/mediaStore';
import { AmbientWeddingAudio } from '../utils/ambientAudio';

interface AdminMusicTabProps {
  music: CustomMusicState;
  uid: string;
}

export function AdminMusicTab({ music, uid }: AdminMusicTabProps) {
  const [urlInput, setUrlInput] = useState(music.mode === 'url' ? music.url || '' : '');
  const [savingUrl, setSavingUrl] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const previewAudioRef = useRef<AmbientWeddingAudio | null>(null);

  useEffect(() => {
    if (music.mode === 'url' && music.url) {
      setUrlInput(music.url);
    } else {
      setUrlInput('');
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
    if (!music.url) {
      setIsPreviewPlaying(false);
    }
  }, [music.url]);

  const hasMusicLink = Boolean(music.mode === 'url' && music.url);

  const handleTogglePreview = async () => {
    const engine = previewAudioRef.current;
    if (!engine || !hasMusicLink) return;
    if (isPreviewPlaying) {
      engine.pause();
      setIsPreviewPlaying(false);
    } else {
      const started = await engine.play();
      setIsPreviewPlaying(started);
      if (!started) {
        setFeedback({
          type: 'error',
          text: 'پخش این لینک صوتی توسط مرورگر امکان‌پذیر نبود. مطمئن شوید لینک مستقیم فایل صوتی (مثلاً .mp3) وارد شده است.',
        });
      }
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
        text: 'لینک موزیک پس‌زمینه با موفقیت ذخیره شد و اکنون برای مهمانان پخش می‌شود.',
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

  const handleClearMusic = async () => {
    setClearing(true);
    setFeedback(null);
    try {
      previewAudioRef.current?.pause();
      setIsPreviewPlaying(false);
      await resetCustomMusic(uid);
      setUrlInput('');
      setFeedback({
        type: 'success',
        text: 'لینک موزیک حذف شد. کارت دعوت تا ثبت لینک جدید بدون صدا خواهد بود.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'حذف لینک موزیک انجام نشد.',
      });
    } finally {
      setClearing(false);
    }
  };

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
                  {hasMusicLink ? 'لینک صوتی فعال' : 'بدون موزیک'}
                </span>
              </div>
              <p className="mt-1 truncate text-[13.5px] font-medium text-[#5e564e]">
                {hasMusicLink ? music.name : 'هنوز لینکی برای موزیک پس‌زمینه ثبت نشده است'}
              </p>
              {hasMusicLink && music.url && (
                <p dir="ltr" className="mt-0.5 truncate text-left text-[11.5px] text-[#8d857b]">
                  {music.url}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!hasMusicLink}
              onClick={() => void handleTogglePreview()}
              data-testid="admin-music-preview-btn"
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#9a7b3e] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#866933] disabled:cursor-not-allowed disabled:opacity-45"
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

            {hasMusicLink && (
              <button
                type="button"
                disabled={clearing}
                onClick={() => void handleClearMusic()}
                data-testid="admin-music-clear-btn"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#ebd0d0] bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#a33838] hover:bg-[#fdf4f4] disabled:opacity-60"
              >
                {clearing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>حذف موزیک</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Direct Audio URL */}
      <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
        <h3 className="text-[15px] font-bold text-[#2b2622]">لینک مستقیم موزیک پس‌زمینه</h3>
        <p className="mt-1 text-[12.5px] leading-relaxed text-[#7c746b]">
          موزیک پیش‌فرض حذف شده است و فقط موزیکی پخش می‌شود که لینک مستقیم آن (مانند MP3، M4A یا
          OGG) را در کادر زیر وارد و ثبت کنید.
        </p>

        <form onSubmit={handleSaveUrl} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c9389]" />
            <input
              type="url"
              dir="ltr"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              data-testid="admin-music-url-input"
              placeholder="https://example.com/wedding-music.mp3"
              className="w-full rounded-lg border border-[#dfd8ce] bg-white py-2.5 pl-9 pr-3.5 text-[13.5px] text-[#2e2925] placeholder:text-[#a69e94] focus:border-[#9a7b3e] focus:outline-none focus:ring-2 focus:ring-[#9a7b3e]/15"
            />
          </div>
          <button
            type="submit"
            disabled={savingUrl || !urlInput.trim()}
            data-testid="admin-music-save-url-btn"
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
