import { ChangeEvent, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Crosshair,
  Loader2,
  Move,
  RotateCcw,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  BUILTIN_FONTS,
  DEFAULT_TEXT_LAYOUT,
  TextBlockId,
  TextLayoutStyle,
  WeddingEventConfig,
} from '../data/weddingConfig';
import { deleteCustomFont, uploadCustomFontFile } from '../lib/mediaStore';
import { resolveFontFamily, UploadedFontItem } from '../utils/customFonts';
import { toPersianDigits } from '../utils/countdown';
import { InvitationCard } from './InvitationCard';

interface AdminTypographyTabProps {
  draft: WeddingEventConfig;
  customFonts: UploadedFontItem[];
  uid: string;
  onUpdateBlock: (id: TextBlockId, patch: Partial<TextLayoutStyle>) => void;
  onApplyFontToSide: (side: 'persian' | 'english', fontId: string) => void;
  onResetBlock: (id: TextBlockId) => void;
  onResetAllLayout: () => void;
}

const PERSIAN_BLOCKS: { id: TextBlockId; label: string }[] = [
  { id: 'p_bismillah', label: 'عبارت بالای کارت' },
  { id: 'p_couple', label: 'نام عروس و داماد' },
  { id: 'p_family', label: 'نام خانوادگی‌ها' },
  { id: 'p_poem', label: 'شعر کارت' },
  { id: 'p_note', label: 'متن دعوت‌نامه' },
  { id: 'p_schedule', label: 'تاریخ، ساعت و تالار' },
];

const ENGLISH_BLOCKS: { id: TextBlockId; label: string }[] = [
  { id: 'e_dateRibbon', label: 'نوار عمودی تاریخ' },
  { id: 'e_kicker', label: 'متن بالای نام‌ها' },
  { id: 'e_names', label: 'نام‌های انگلیسی' },
  { id: 'e_fullDate', label: 'تاریخ کامل انگلیسی' },
  { id: 'e_address', label: 'آدرس انگلیسی' },
];

export function AdminTypographyTab({
  draft,
  customFonts,
  uid,
  onUpdateBlock,
  onApplyFontToSide,
  onResetBlock,
  onResetAllLayout,
}: AdminTypographyTabProps) {
  const [side, setSide] = useState<'persian' | 'english'>('persian');
  const [selectedBlockId, setSelectedBlockId] = useState<TextBlockId>('p_couple');

  // Custom font upload state
  const [fontDisplayName, setFontDisplayName] = useState('');
  const [uploadingFont, setUploadingFont] = useState(false);
  const [deletingFontId, setDeletingFontId] = useState<string | null>(null);
  const [confirmDeleteFontId, setConfirmDeleteFontId] = useState<string | null>(null);
  const [fontFeedback, setFontFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeBlocks = side === 'persian' ? PERSIAN_BLOCKS : ENGLISH_BLOCKS;
  const activeLayout: TextLayoutStyle =
    draft.textLayout?.[selectedBlockId] ?? DEFAULT_TEXT_LAYOUT[selectedBlockId];

  const handleSwitchSide = (nextSide: 'persian' | 'english') => {
    setSide(nextSide);
    setSelectedBlockId(nextSide === 'persian' ? 'p_couple' : 'e_names');
  };

  const nudge = (dx: number, dy: number) => {
    const nextX = Math.max(-150, Math.min(150, activeLayout.x + dx));
    const nextY = Math.max(-220, Math.min(220, activeLayout.y + dy));
    onUpdateBlock(selectedBlockId, { x: nextX, y: nextY });
  };

  const handleFontFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingFont(true);
    setFontFeedback(null);
    try {
      const uploaded = await uploadCustomFontFile(file, fontDisplayName, uid);
      setFontDisplayName('');
      onUpdateBlock(selectedBlockId, { fontId: uploaded.id });
      setFontFeedback({
        type: 'success',
        text: `فونت «${uploaded.name}» با موفقیت آپلود و روی بخش انتخاب‌شده اعمال شد. برای انتشار نهایی روی «ذخیره تغییرات» کلیک کنید.`,
      });
    } catch (err) {
      setFontFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'آپلود فونت انجام نشد. لطفاً فرمت و حجم فایل را بررسی کنید.',
      });
    } finally {
      setUploadingFont(false);
    }
  };

  const handleDeleteFont = async (fontId: string) => {
    setDeletingFontId(fontId);
    setFontFeedback(null);
    try {
      await deleteCustomFont(fontId);
      // Reset any block currently referencing the deleted font
      for (const b of [...PERSIAN_BLOCKS, ...ENGLISH_BLOCKS]) {
        if (draft.textLayout?.[b.id]?.fontId === fontId) {
          onUpdateBlock(b.id, { fontId: '' });
        }
      }
      setConfirmDeleteFontId(null);
      setFontFeedback({ type: 'success', text: 'فونت سفارشی با موفقیت حذف شد.' });
    } catch {
      setFontFeedback({ type: 'error', text: 'حذف فونت انجام نشد.' });
    } finally {
      setDeletingFontId(null);
    }
  };

  return (
    <div
      data-testid="admin-typography-tab"
      className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[360px_minmax(0,1fr)]"
    >
      {/* ==================== INTERACTIVE DRAGGABLE CARD CANVAS ==================== */}
      <aside className="space-y-4 xl:sticky xl:top-6">
        <div className="rounded-xl border border-[#e5dfd6] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-[14.5px] font-bold text-[#2b2622]">
              <Move className="h-4 w-4 text-[#9a7b3e]" />
              <span>بوم تعاملی جابجایی متن‌ها</span>
            </h2>
            <button
              type="button"
              onClick={onResetAllLayout}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#dfd8ce] bg-[#faf9f7] px-2.5 py-1 text-[11.5px] font-semibold text-[#665e55] hover:bg-[#f2eee7]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>ریست کل</span>
            </button>
          </div>

          {/* Side Switcher */}
          <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-lg bg-[#f4f0ea] p-1">
            <button
              type="button"
              onClick={() => handleSwitchSide('persian')}
              className={`cursor-pointer rounded-md py-1.5 text-[12.5px] font-semibold transition-colors ${
                side === 'persian'
                  ? 'bg-white text-[#2b2622] shadow-xs'
                  : 'text-[#6c645b] hover:text-[#2b2622]'
              }`}
            >
              روی فارسی کارت
            </button>
            <button
              type="button"
              onClick={() => handleSwitchSide('english')}
              className={`cursor-pointer rounded-md py-1.5 text-[12.5px] font-semibold transition-colors ${
                side === 'english'
                  ? 'bg-white text-[#2b2622] shadow-xs'
                  : 'text-[#6c645b] hover:text-[#2b2622]'
              }`}
            >
              پشت انگلیسی کارت
            </button>
          </div>

          <p className="mt-2.5 text-[11.5px] leading-relaxed text-[#7c746b]">
            روی هر بخش متنی کلیک کنید و با کشیدن (Drag) جای آن را مستقیماً روی کارت جابجا کنید.
          </p>

          {/* Draggable Card Stage */}
          <div
            style={{
              backgroundColor: draft.theme.stageBg,
              backgroundImage: `url(${draft.assets.bridalLaceBg})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
            className="mt-3 flex justify-center rounded-lg py-4"
          >
            <InvitationCard
              config={draft}
              width={296}
              height={420}
              isFlipped={side === 'english'}
              interactive={false}
              onFlip={() => {}}
              customFonts={customFonts}
              editMode={true}
              selectedBlockId={selectedBlockId}
              onSelectBlock={(id) => setSelectedBlockId(id)}
              onMoveBlock={(id, x, y) => onUpdateBlock(id, { x, y })}
            />
          </div>

          <div
            dir="ltr"
            className="mt-3 flex items-center justify-between rounded-lg bg-[#faf8f5] px-3 py-2 text-[11.5px] text-[#665e55] tabular-nums"
          >
            <span>X: {activeLayout.x}px</span>
            <span>Y: {activeLayout.y}px</span>
            <span>Scale: {Math.round(activeLayout.fontScale * 100)}%</span>
          </div>
        </div>
      </aside>

      {/* ==================== POSITION, FONT & UPLOAD CONTROLS ==================== */}
      <div className="space-y-5">
        {/* 1. Selected Text Block Controls */}
        <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15.5px] font-bold text-[#2b2622]">
                تنظیم موقعیت، اندازه و فونت متن‌ها
              </h2>
              <p className="mt-1 text-[12.5px] text-[#7c746b]">
                ابتدا بخش مورد نظر را از لیست زیر یا مستقیماً از روی کارت انتخاب کنید.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onResetBlock(selectedBlockId)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#dfd8ce] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#5c544c] hover:bg-[#f6f3ee]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>بازگردانی این متن</span>
            </button>
          </div>

          {/* Block Selector Grid */}
          <div className="mt-4 flex flex-wrap gap-2">
            {activeBlocks.map((b) => {
              const active = selectedBlockId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBlockId(b.id)}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                    active
                      ? 'border-[#9a7b3e] bg-[#fbf7ee] text-[#7b602d]'
                      : 'border-[#e5dfd6] bg-white text-[#5d554d] hover:bg-[#f7f4ef]'
                  }`}
                >
                  {b.label}
                </button>
              );
            })}
          </div>

          {/* Position & Scale Controls */}
          <div className="mt-5 grid grid-cols-1 gap-5 border-t border-[#f0ece5] pt-5 md:grid-cols-[1fr_auto]">
            <div className="space-y-4">
              {/* X Slider */}
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-semibold text-[#474039]">جابجایی افقی (چپ / راست)</span>
                  <span dir="ltr" className="font-mono text-[#7c746b] tabular-nums">
                    {activeLayout.x}px
                  </span>
                </div>
                <input
                  type="range"
                  min={-150}
                  max={150}
                  step={1}
                  value={activeLayout.x}
                  onChange={(e) => onUpdateBlock(selectedBlockId, { x: Number(e.target.value) })}
                  className="w-full accent-[#9a7b3e]"
                />
              </label>

              {/* Y Slider */}
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-semibold text-[#474039]">جابجایی عمودی (بالا / پایین)</span>
                  <span dir="ltr" className="font-mono text-[#7c746b] tabular-nums">
                    {activeLayout.y}px
                  </span>
                </div>
                <input
                  type="range"
                  min={-220}
                  max={220}
                  step={1}
                  value={activeLayout.y}
                  onChange={(e) => onUpdateBlock(selectedBlockId, { y: Number(e.target.value) })}
                  className="w-full accent-[#9a7b3e]"
                />
              </label>

              {/* Font Scale Slider */}
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-semibold text-[#474039]">اندازه فونت این بخش</span>
                  <span className="font-semibold text-[#7b602d] tabular-nums">
                    {toPersianDigits(Math.round(activeLayout.fontScale * 100))}٪
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.05}
                  value={activeLayout.fontScale}
                  onChange={(e) =>
                    onUpdateBlock(selectedBlockId, { fontScale: Number(e.target.value) })
                  }
                  className="w-full accent-[#9a7b3e]"
                />
              </label>
            </div>

            {/* Precision Nudge Pad */}
            <div className="flex flex-col items-center justify-center rounded-xl border border-[#ece6dd] bg-[#faf9f7] p-3">
              <span className="mb-2 text-[11.5px] font-semibold text-[#6e665e]">حرکت دقیق</span>
              <div dir="ltr" className="grid grid-cols-3 gap-1.5">
                <span />
                <button
                  type="button"
                  onClick={() => nudge(0, -3)}
                  aria-label="حرکت به بالا"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#dfd8ce] bg-white text-[#474039] hover:border-[#9a7b3e] hover:text-[#9a7b3e]"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <span />
                <button
                  type="button"
                  onClick={() => nudge(-3, 0)}
                  aria-label="حرکت به چپ"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#dfd8ce] bg-white text-[#474039] hover:border-[#9a7b3e] hover:text-[#9a7b3e]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateBlock(selectedBlockId, { x: 0, y: 0 })}
                  aria-label="مرکز کردن موقعیت"
                  title="بازگشت به مرکز (۰, ۰)"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#dfd8ce] bg-[#fbf7ee] text-[#9a7b3e] hover:bg-[#f4ebd8]"
                >
                  <Crosshair className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => nudge(3, 0)}
                  aria-label="حرکت به راست"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#dfd8ce] bg-white text-[#474039] hover:border-[#9a7b3e] hover:text-[#9a7b3e]"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
                <span />
                <button
                  type="button"
                  onClick={() => nudge(0, 3)}
                  aria-label="حرکت به پایین"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#dfd8ce] bg-white text-[#474039] hover:border-[#9a7b3e] hover:text-[#9a7b3e]"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <span />
              </div>
            </div>
          </div>

          {/* Font Selector */}
          <div className="mt-5 border-t border-[#f0ece5] pt-5">
            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#474039]">
                <Type className="h-4 w-4 text-[#9a7b3e]" />
                <span>فونت این بخش متنی</span>
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={activeLayout.fontId}
                  onChange={(e) => onUpdateBlock(selectedBlockId, { fontId: e.target.value })}
                  className="min-w-[220px] flex-1 rounded-lg border border-[#dfd8ce] bg-white px-3.5 py-2.5 text-[13.5px] text-[#2e2925] focus:border-[#9a7b3e] focus:outline-none focus:ring-2 focus:ring-[#9a7b3e]/15"
                >
                  <optgroup label="فونت‌های آماده">
                    {BUILTIN_FONTS.map((f) => (
                      <option key={f.id || 'default'} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </optgroup>
                  {customFonts.length > 0 && (
                    <optgroup label="فونت‌های آپلودشده شما">
                      {customFonts.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>

                <button
                  type="button"
                  onClick={() => onApplyFontToSide(side, activeLayout.fontId)}
                  className="cursor-pointer rounded-lg border border-[#dfd8ce] bg-[#faf8f4] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#5a5147] transition-colors hover:border-[#9a7b3e] hover:bg-[#fbf7ee] hover:text-[#7b602d]"
                >
                  اعمال این فونت به کل این سمت کارت
                </button>
              </div>
            </label>
          </div>
        </section>

        {/* 2. Custom Font Uploader & Manager */}
        <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
          <h2 className="text-[15.5px] font-bold text-[#2b2622]">
            آپلود فونت اختصاصی (WOFF2 / TTF / OTF)
          </h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#7c746b]">
            می‌توانید فونت فارسی یا انگلیسی دلخواه خود (مانند نستعلیق، ایران‌سنس، وزیر یا فونت دست‌نویس
            انگلیسی) را تا حجم ۱.۵ مگابایت آپلود کنید تا روی کارت مهمانان نیز نمایش داده شود.
          </p>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="block flex-1 space-y-1.5">
              <span className="block text-[12.5px] font-semibold text-[#474039]">
                نام نمایشی فونت (اختیاری)
              </span>
              <input
                type="text"
                value={fontDisplayName}
                onChange={(e) => setFontDisplayName(e.target.value)}
                maxLength={60}
                placeholder="مثلاً: نستعلیق اختصاصی یا ایران‌سنس"
                className="w-full rounded-lg border border-[#dfd8ce] bg-white px-3.5 py-2.5 text-[13.5px] text-[#2e2925] placeholder:text-[#a69e94] focus:border-[#9a7b3e] focus:outline-none"
              />
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept=".woff2,.woff,.ttf,.otf"
              onChange={handleFontFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingFont}
              onClick={() => fileInputRef.current?.click()}
              data-testid="upload-custom-font-btn"
              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#9a7b3e] px-4 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#866933] disabled:cursor-wait disabled:opacity-70"
            >
              {uploadingFont ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>در حال آپلود فونت...</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span>انتخاب و آپلود فایل فونت</span>
                </>
              )}
            </button>
          </div>

          {fontFeedback && (
            <div
              role="status"
              className={`mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-[12.5px] font-medium ${
                fontFeedback.type === 'success'
                  ? 'border-[#c8dfc9] bg-[#f1f8f1] text-[#2e5831]'
                  : 'border-[#efd0d0] bg-[#fdf4f4] text-[#a33838]'
              }`}
            >
              {fontFeedback.type === 'success' && <Check className="h-4 w-4 shrink-0" />}
              <span>{fontFeedback.text}</span>
            </div>
          )}

          {/* Uploaded Fonts List */}
          <div className="mt-5 space-y-2.5">
            <div className="text-[12.5px] font-semibold text-[#5a5249]">
              فونت‌های آپلودشده ({toPersianDigits(customFonts.length)})
            </div>

            {customFonts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#dfd8ce] bg-[#faf9f7] px-4 py-6 text-center text-[12.5px] text-[#847c73]">
                هنوز فونت اختصاصی آپلود نکرده‌اید. پس از آپلود، پیش‌نمایش هر فونت اینجا نمایش داده
                می‌شود.
              </div>
            ) : (
              <ul className="divide-y divide-[#efeae2] overflow-hidden rounded-lg border border-[#e5dfd6]">
                {customFonts.map((font) => {
                  const isApplied = activeLayout.fontId === font.id;
                  return (
                    <li
                      key={font.id}
                      className="flex flex-col justify-between gap-3 bg-white px-4 py-3 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[13.5px] font-bold text-[#2b2622]">
                            {font.name}
                          </span>
                          {isApplied && (
                            <span className="rounded bg-[#fbf7ee] px-2 py-0.5 text-[11px] font-semibold text-[#8c6d31]">
                              فعال روی متن انتخابی
                            </span>
                          )}
                        </div>
                        <p
                          style={{ fontFamily: resolveFontFamily(font.id, customFonts) }}
                          className="mt-1 truncate text-[15px] text-[#5e564e]"
                        >
                          به نام خداوند جان و خرد — Wedding Invitation
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onUpdateBlock(selectedBlockId, { fontId: font.id })}
                          className="cursor-pointer rounded-lg border border-[#dfd8ce] bg-[#faf8f4] px-3 py-1.5 text-[12px] font-semibold text-[#4b433b] hover:border-[#9a7b3e] hover:text-[#7b602d]"
                        >
                          اعمال به متن فعلی
                        </button>

                        {confirmDeleteFontId === font.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingFontId === font.id}
                              onClick={() => void handleDeleteFont(font.id)}
                              className="cursor-pointer rounded-md bg-[#b94444] px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-[#9f3838]"
                            >
                              {deletingFontId === font.id ? '...' : 'حذف'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteFontId(null)}
                              className="cursor-pointer rounded-md border border-[#dfd8ce] px-2 py-1 text-[11.5px] text-[#665f57]"
                            >
                              لغو
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteFontId(font.id)}
                            aria-label={`حذف فونت ${font.name}`}
                            className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-[#e5dfd6] p-1.5 text-[#8a8178] hover:bg-[#fdf2f2] hover:text-[#b44343]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
