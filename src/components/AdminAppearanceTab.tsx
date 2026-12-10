import { useRef, useState } from 'react';
import {
  Check,
  EyeOff,
  Image as ImageIcon,
  Link2,
  Loader2,
  Palette,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { THEME_PRESETS, WEDDING_CONFIG, WeddingEventConfig } from '../data/weddingConfig';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import { sanitizeHexColor } from '../utils/invitationSanitizer';

type ThemeKey = keyof WeddingEventConfig['theme'];
type AssetKey = keyof WeddingEventConfig['assets'];

interface AdminAppearanceTabProps {
  draft: WeddingEventConfig;
  onUpdateTheme: <K extends ThemeKey>(key: K, value: WeddingEventConfig['theme'][K]) => void;
  onApplyThemePreset: (theme: WeddingEventConfig['theme']) => void;
  onResetTheme: () => void;
  onUpdateAsset: <K extends AssetKey>(key: K, value: WeddingEventConfig['assets'][K]) => void;
  onResetAssets: () => void;
}

interface ColorFieldSpec {
  key: ThemeKey;
  label: string;
}

const COLOR_GROUPS: { title: string; subtitle: string; fields: ColorFieldSpec[] }[] = [
  {
    title: 'رنگ‌های روی فارسی کارت',
    subtitle: 'رنگ زمینه (در حالت بدون تصویر)، متن خوشنویسی و رنگ طلایی نام عروس و داماد',
    fields: [
      { key: 'persianCardBg', label: 'رنگ زمینه روی فارسی کارت' },
      { key: 'persianCardText', label: 'رنگ متن و حاشیه روی فارسی' },
      { key: 'persianCardAccent', label: 'رنگ نام عروس و داماد و روز' },
    ],
  },
  {
    title: 'رنگ‌های پشت انگلیسی و تمبر پاکت',
    subtitle: 'کارت انگلیسی، نوار تاریخ عمودی و جزئیات تمبر',
    fields: [
      { key: 'englishCardBg', label: 'رنگ زمینه پشت انگلیسی' },
      { key: 'englishCardText', label: 'رنگ متن و کادر انگلیسی' },
      { key: 'englishCardAccent', label: 'رنگ نام‌های انگلیسی' },
      { key: 'englishRibbonBg', label: 'پس‌زمینه نوار عمودی تاریخ' },
      { key: 'stampAccent', label: 'رنگ برجسته تمبر پاکت' },
    ],
  },
  {
    title: 'رنگ‌های صفحه، دکمه‌ها و پنجره اطلاعات مراسم',
    subtitle: 'هاله پس‌زمینه، دکمه‌های شناور پایین و پنجره ثبت حضور',
    fields: [
      { key: 'stageBg', label: 'رنگ پایه و هاله صفحه اصلی' },
      { key: 'controlsBg', label: 'پس‌زمینه دکمه‌های شناور پایین' },
      { key: 'controlsText', label: 'رنگ متن و آیکون دکمه‌های پایین' },
      { key: 'modalBg', label: 'پس‌زمینه پنجره اطلاعات مراسم' },
      { key: 'modalText', label: 'رنگ متن پنجره اطلاعات مراسم' },
      { key: 'modalAccent', label: 'رنگ دکمه ثبت و گزینه انتخاب‌شده' },
      { key: 'modalDivider', label: 'رنگ خطوط تزئینی و جداکننده قلب' },
    ],
  },
];

interface AssetFieldSpec {
  key: AssetKey;
  label: string;
  description: string;
  maxDimension: number;
  preserveTransparency: boolean;
  fit: 'cover' | 'contain';
  allowClear?: boolean;
  clearLabel?: string;
}

const ASSET_FIELDS: AssetFieldSpec[] = [
  {
    key: 'persianCardBgImage',
    label: 'تصویر پس‌زمینه روی فارسی کارت',
    description: 'تصویر کامل پشت متن‌های فارسی کارت (در صورت حذف، رنگ ساده روی کارت نمایش داده می‌شود)',
    maxDimension: 720,
    preserveTransparency: false,
    fit: 'cover',
    allowClear: true,
    clearLabel: 'حذف (رنگ ساده)',
  },
  {
    key: 'englishCardBgImage',
    label: 'تصویر پس‌زمینه پشت انگلیسی کارت',
    description: 'تصویر کامل پشت متن‌های انگلیسی کارت (در صورت حذف، رنگ ساده نمایش داده می‌شود)',
    maxDimension: 720,
    preserveTransparency: false,
    fit: 'cover',
    allowClear: true,
    clearLabel: 'حذف (رنگ ساده)',
  },
  {
    key: 'bridalLaceBg',
    label: 'تصویر پس‌زمینه کل صفحه',
    description: 'تصویر زمینه پشت پاکت و کارت (تور عروس)',
    maxDimension: 680,
    preserveTransparency: false,
    fit: 'cover',
  },
  {
    key: 'parchmentMarble',
    label: 'بافت بیرونی پاکت',
    description: 'کاغذ رویی، پشت و لبه‌های تاشده پاکت دعوت',
    maxDimension: 680,
    preserveTransparency: false,
    fit: 'cover',
  },
  {
    key: 'champagneLining',
    label: 'آستر داخلی پاکت',
    description: 'بافت ساتن داخلی که هنگام باز شدن درب پاکت دیده می‌شود',
    maxDimension: 680,
    preserveTransparency: false,
    fit: 'cover',
  },
  {
    key: 'callaLily',
    label: 'گل بالای کارت (سمت چپ)',
    description: 'گل تزئینی بالای هر دو روی کارت (قابل حذف یا جایگزینی)',
    maxDimension: 420,
    preserveTransparency: true,
    fit: 'contain',
    allowClear: true,
    clearLabel: 'مخفی کردن گل',
  },
  {
    key: 'whiteOrchid',
    label: 'گل پایین کارت (سمت راست)',
    description: 'گل تزئینی پایین هر دو روی کارت (قابل حذف یا جایگزینی)',
    maxDimension: 420,
    preserveTransparency: true,
    fit: 'contain',
    allowClear: true,
    clearLabel: 'مخفی کردن گل',
  },
  {
    key: 'goldenWaxSeal',
    label: 'مهر موم روی پاکت',
    description: 'مهر طلایی مرکز درب پاکت بسته (ترجیحاً دایره‌ای یا شفاف)',
    maxDimension: 360,
    preserveTransparency: true,
    fit: 'contain',
  },
];

function ColorPickerRow({
  label,
  value,
  defaultValue,
  onChange,
}: {
  label: string;
  value: string;
  defaultValue: string;
  onChange: (next: string) => void;
}) {
  const [hexDraft, setHexDraft] = useState(value);
  const displayHex = hexDraft.toLowerCase() === value.toLowerCase() ? hexDraft : value;
  const isCustom = value.toLowerCase() !== defaultValue.toLowerCase();

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-[#ece6dd] bg-[#fcfbf9] px-3 py-2.5">
      <div className="min-w-0">
        <div className="truncate text-[13px] font-semibold text-[#3a342e]">{label}</div>
        {isCustom && (
          <button
            type="button"
            onClick={() => {
              setHexDraft(defaultValue);
              onChange(defaultValue);
            }}
            className="mt-0.5 cursor-pointer text-[11px] font-medium text-[#9a7b3e] hover:underline"
          >
            بازگشت به پیش‌فرض
          </button>
        )}
      </div>

      <div dir="ltr" className="flex shrink-0 items-center gap-2">
        <input
          type="text"
          aria-label={`${label} کد رنگ`}
          value={displayHex}
          maxLength={7}
          onChange={(e) => {
            const raw = e.target.value;
            setHexDraft(raw);
            const normalized = raw.startsWith('#') ? raw : `#${raw}`;
            if (/^#[0-9a-fA-F]{6}$/.test(normalized)) {
              onChange(sanitizeHexColor(normalized, defaultValue));
            }
          }}
          onBlur={() => setHexDraft(value)}
          className="w-[82px] rounded-md border border-[#dfd8ce] bg-white px-2 py-1 text-center font-mono text-[12px] text-[#35302b] focus:border-[#9a7b3e] focus:outline-none"
        />
        <label className="relative block h-8 w-8 cursor-pointer overflow-hidden rounded-md border border-[#d6cec2] shadow-xs">
          <input
            type="color"
            aria-label={label}
            value={value}
            onChange={(e) => {
              const next = e.target.value.toLowerCase();
              setHexDraft(next);
              onChange(next);
            }}
            className="absolute -inset-2 h-12 w-12 cursor-pointer border-0 bg-transparent p-0"
          />
        </label>
      </div>
    </div>
  );
}

function AssetEditorCard({
  spec,
  value,
  defaultValue,
  onChange,
}: {
  spec: AssetFieldSpec;
  value: string;
  defaultValue: string;
  onChange: (next: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');

  const isEmpty = !value;
  const isDataUrl = value.startsWith('data:image/');
  const isCustom = value !== defaultValue;
  const approxKb = isDataUrl ? Math.max(1, Math.round((value.length * 0.75) / 1024)) : null;

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxDimension: spec.maxDimension,
        maxChars: 95_000,
        preserveTransparency: spec.preserveTransparency,
      });
      onChange(dataUrl);
      setUrlInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'پردازش تصویر انجام نشد.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (
      !trimmed.startsWith('https://') &&
      !trimmed.startsWith('http://') &&
      !trimmed.startsWith('/')
    ) {
      setError('لینک تصویر باید با https:// شروع شود.');
      return;
    }
    setError(null);
    onChange(trimmed);
    setUrlInput('');
  };

  return (
    <div
      data-testid={`asset-editor-${spec.key}`}
      className="rounded-xl border border-[#e7e1d8] bg-[#fcfbf9] p-4"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        {/* Live Thumbnail Preview */}
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#dfd8ce] bg-[#f1ede6]">
          {isEmpty ? (
            <div className="flex flex-col items-center gap-1 text-center text-[10.5px] text-[#8d847a]">
              <EyeOff className="h-4 w-4" />
              <span>بدون تصویر</span>
            </div>
          ) : (
            <img
              src={value}
              alt={spec.label}
              referrerPolicy="no-referrer"
              className={`h-full w-full ${spec.fit === 'cover' ? 'object-cover' : 'object-contain p-1.5'}`}
            />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-bold text-[#2f2a25]">{spec.label}</h3>
              <p className="mt-0.5 text-[12px] text-[#7a7269]">{spec.description}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {spec.allowClear && !isEmpty && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    onChange('');
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#e6d5d5] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#8c4a4a] transition-colors hover:bg-[#fdf5f5]"
                >
                  <EyeOff className="h-3 w-3" />
                  <span>{spec.clearLabel ?? 'حذف تصویر'}</span>
                </button>
              )}
              {isCustom && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    onChange(defaultValue);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#dfd8ce] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#6b6258] transition-colors hover:bg-[#f4f1ec]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>پیش‌فرض</span>
                </button>
              )}
            </div>
          </div>

          {/* Upload Button + Uploaded File Info */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleFileSelected(e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9a7b3e] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#866933] disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>{uploading ? 'در حال بهینه‌سازی...' : 'آپلود از دستگاه'}</span>
            </button>

            {isDataUrl && approxKb !== null && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#eef6ee] px-2.5 py-1 text-[11.5px] font-medium text-[#356338]">
                <Check className="h-3 w-3" />
                <span>تصویر سفارشی ({approxKb} کیلوبایت)</span>
              </span>
            )}
            {!isDataUrl && !isEmpty && isCustom && (
              <span
                dir="ltr"
                className="max-w-[220px] truncate rounded-md bg-[#f1ede6] px-2.5 py-1 font-mono text-[11px] text-[#5e564d]"
                title={value}
              >
                {value}
              </span>
            )}
          </div>

          {/* Optional Direct Image URL Input */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9c9389]" />
              <input
                type="url"
                dir="ltr"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyUrl();
                  }
                }}
                placeholder="یا لینک مستقیم تصویر (https://...)"
                className="w-full rounded-lg border border-[#dfd8ce] bg-white py-1.5 pl-8 pr-3 text-[12px] text-[#2f2a25] placeholder:text-[#a69e94] focus:border-[#9a7b3e] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyUrl}
              disabled={!urlInput.trim()}
              className="shrink-0 cursor-pointer rounded-lg border border-[#dfd8ce] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#564e46] transition-colors hover:bg-[#f4f1ec] disabled:cursor-not-allowed disabled:opacity-45"
            >
              اعمال لینک
            </button>
          </div>

          {error && (
            <p role="alert" className="text-[12px] font-medium text-[#b53d3d]">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminAppearanceTab({
  draft,
  onUpdateTheme,
  onApplyThemePreset,
  onResetTheme,
  onUpdateAsset,
  onResetAssets,
}: AdminAppearanceTabProps) {
  const isPresetActive = (presetTheme: WeddingEventConfig['theme']) =>
    (Object.keys(presetTheme) as ThemeKey[]).every(
      (k) => draft.theme[k].toLowerCase() === presetTheme[k].toLowerCase()
    );

  return (
    <div className="space-y-5" data-testid="admin-appearance-tab">
      {/* 1. All 8 Images Manager (Front & Back Card Backgrounds First) */}
      <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4.5 w-4.5 text-[#9a7b3e]" />
            <div>
              <h2 className="text-[15.5px] font-bold text-[#2b2622]">
                تصاویر پس‌زمینه پشت و روی کارت و کل دعوت‌نامه
              </h2>
              <p className="text-[12px] text-[#7c746b]">
                می‌توانید تصویر پس‌زمینه روی فارسی و پشت انگلیسی کارت و سایر تصاویر را از دستگاه آپلود کنید یا لینک بدهید.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetAssets}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#dfd8ce] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#5c544b] transition-colors hover:bg-[#f5f2ec]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>همه تصاویر پیش‌فرض</span>
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          {ASSET_FIELDS.map((spec) => (
            <AssetEditorCard
              key={spec.key}
              spec={spec}
              value={draft.assets[spec.key]}
              defaultValue={WEDDING_CONFIG.assets[spec.key]}
              onChange={(next) => onUpdateAsset(spec.key, next)}
            />
          ))}
        </div>
      </section>

      {/* 2. Curated Color Presets */}
      <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Palette className="h-4.5 w-4.5 text-[#9a7b3e]" />
            <div>
              <h2 className="text-[15.5px] font-bold text-[#2b2622]">پالت‌های رنگی آماده</h2>
              <p className="text-[12px] text-[#7c746b]">
                با یک کلیک تم کامل رنگ‌ها را تغییر دهید یا پایین‌تر هر رنگ را جداگانه تنظیم کنید.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetTheme}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#dfd8ce] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#5c544b] transition-colors hover:bg-[#f5f2ec]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>رنگ‌های پیش‌فرض</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {THEME_PRESETS.map((preset) => {
            const active = isPresetActive(preset.theme);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyThemePreset(preset.theme)}
                className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-3 text-right transition-all ${
                  active
                    ? 'border-[#9a7b3e] bg-[#fbf7ee] ring-1 ring-[#9a7b3e]/30'
                    : 'border-[#e5dfd6] bg-[#fcfbf9] hover:border-[#c8baa4]'
                }`}
              >
                <span className="text-[13.5px] font-bold text-[#2f2a25]">{preset.label}</span>
                <span className="flex items-center gap-1.5">
                  {[
                    preset.theme.persianCardBg,
                    preset.theme.persianCardAccent,
                    preset.theme.englishCardBg,
                    preset.theme.modalAccent,
                  ].map((swatch, idx) => (
                    <span
                      key={`${preset.id}-${idx}`}
                      style={{ backgroundColor: swatch }}
                      className="h-5 w-5 rounded-full border border-black/15"
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Fine-Grained Color Groups */}
      {COLOR_GROUPS.map((group) => (
        <section
          key={group.title}
          className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6"
        >
          <h2 className="text-[15.5px] font-bold text-[#2b2622]">{group.title}</h2>
          <p className="mt-0.5 text-[12px] text-[#7c746b]">{group.subtitle}</p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {group.fields.map((field) => (
              <ColorPickerRow
                key={field.key}
                label={field.label}
                value={draft.theme[field.key]}
                defaultValue={WEDDING_CONFIG.theme[field.key]}
                onChange={(next) => onUpdateTheme(field.key, next)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
