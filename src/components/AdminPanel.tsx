import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import {
  Check,
  Copy,
  ExternalLink,
  FlipHorizontal2,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DEFAULT_TEXT_LAYOUT,
  NavigationLinkSlot,
  TextBlockId,
  TextLayoutStyle,
  WEDDING_CONFIG,
  WeddingEventConfig,
} from '../data/weddingConfig';
import { auth, googleProvider } from '../lib/firebase';
import {
  AdminRsvpRecord,
  checkIsAuthorizedAdmin,
  deleteAdminRsvp,
  fetchAdminRsvps,
  saveInvitationConfig,
  subscribeInvitationConfig,
} from '../lib/invitationStore';
import {
  DEFAULT_LINKED_MUSIC,
  InvitationMediaBundle,
  subscribeInvitationMedia,
} from '../lib/mediaStore';
import { PUBLIC_CARD_URL } from '../utils/adminRouting';
import { formatAdminAuthError, FormattedAuthError } from '../utils/authErrorMessages';
import { toPersianDigits } from '../utils/countdown';
import {
  parseGoogleMapsCoordinates,
  sanitizeNavigationUrl,
} from '../utils/invitationSanitizer';
import { AdminAppearanceTab } from './AdminAppearanceTab';
import { AdminBackupTab } from './AdminBackupTab';
import { AdminMusicTab } from './AdminMusicTab';
import { AdminTypographyTab } from './AdminTypographyTab';
import { InvitationCard } from './InvitationCard';

type AdminTab =
  | 'persian'
  | 'english'
  | 'ceremony'
  | 'appearance'
  | 'typography'
  | 'music'
  | 'rsvps'
  | 'backup';
type RsvpFilter = 'all' | 'yes' | 'no';

function toDatetimeLocalValue(iso: string): string {
  if (!iso) return '2026-12-24T18:00';
  return iso.length >= 16 ? iso.slice(0, 16) : iso;
}

function fromDatetimeLocalValue(val: string): string {
  if (!val) return WEDDING_CONFIG.detailsModal.eventTargetIso;
  return val.length === 16 ? `${val}:00` : val;
}

interface FieldInputProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  dir?: 'rtl' | 'ltr';
  placeholder?: string;
  hint?: string;
  maxLength?: number;
}

function FieldInput({
  label,
  value,
  onChange,
  dir = 'rtl',
  placeholder,
  hint,
  maxLength,
}: FieldInputProps) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-[13px] font-semibold text-[#474039]">{label}</span>
      <input
        type="text"
        dir={dir}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-[#dfd8ce] bg-white px-3.5 py-2.5 text-[14px] text-[#2e2925] transition-colors placeholder:text-[#a69e94] focus:border-[#9a7b3e] focus:outline-none focus:ring-2 focus:ring-[#9a7b3e]/15"
      />
      {hint && <span className="block text-[11.5px] text-[#837b71]">{hint}</span>}
    </label>
  );
}

export function AdminPanel() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [authError, setAuthError] = useState<FormattedAuthError | null>(null);
  const [copiedAuthHost, setCopiedAuthHost] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const [savedConfig, setSavedConfig] = useState<WeddingEventConfig>(() =>
    structuredClone(WEDDING_CONFIG)
  );
  const [draft, setDraft] = useState<WeddingEventConfig>(() => structuredClone(WEDDING_CONFIG));
  const [media, setMedia] = useState<InvitationMediaBundle>({
    music: { ...DEFAULT_LINKED_MUSIC },
    fonts: [],
  });
  const [hasRemoteDoc, setHasRemoteDoc] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('persian');
  const [previewFlipped, setPreviewFlipped] = useState(false);
  const [mapLinkInput, setMapLinkInput] = useState('');
  const [mapLinkFeedback, setMapLinkFeedback] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [confirmReset, setConfirmReset] = useState(false);

  // RSVP management state
  const [rsvps, setRsvps] = useState<AdminRsvpRecord[]>([]);
  const [rsvpsLoading, setRsvpsLoading] = useState(false);
  const [rsvpsError, setRsvpsError] = useState<string | null>(null);
  const [rsvpFilter, setRsvpFilter] = useState<RsvpFilter>('all');
  const [rsvpSearch, setRsvpSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const publicUrl = PUBLIC_CARD_URL;

  const isTopLevelWindow = useMemo(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.self === window.top;
    } catch {
      return false;
    }
  }, []);

  // Capture any pending redirect sign-in result (used on mobile / popup-blocked browsers)
  useEffect(() => {
    let active = true;
    void getRedirectResult(auth).catch((err) => {
      if (!active) return;
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      setAuthError(formatAdminAuthError(err, host, firebaseConfig.projectId));
    });
    return () => {
      active = false;
    };
  }, []);

  // Auth listener & admin check
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      if (nextUser) {
        setAuthError(null);
      }
      if (!nextUser) {
        setIsAuthorized(false);
        setAuthLoading(false);
        return;
      }
      setAuthLoading(true);
      const allowed = await checkIsAuthorizedAdmin(nextUser);
      if (!active) return;
      setIsAuthorized(allowed);
      setAuthLoading(false);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const hasLocalEditsRef = useRef(false);

  // Subscribe to live invitation config once authorized
  useEffect(() => {
    if (!isAuthorized) return;
    let initialized = false;
    const unsub = subscribeInvitationConfig((remoteConfig, exists) => {
      setSavedConfig(remoteConfig);
      setHasRemoteDoc(exists);
      if (!initialized && !hasLocalEditsRef.current) {
        setDraft(structuredClone(remoteConfig));
        initialized = true;
      }
    });
    return () => unsub();
  }, [isAuthorized]);

  // Subscribe to live media bundle (background music + custom uploaded fonts)
  useEffect(() => {
    if (!isAuthorized) return;
    return subscribeInvitationMedia((nextMedia) => {
      setMedia(nextMedia);
    });
  }, [isAuthorized]);

  const loadRsvps = useCallback(async () => {
    setRsvpsLoading(true);
    setRsvpsError(null);
    try {
      const list = await fetchAdminRsvps();
      setRsvps(list);
    } catch {
      setRsvpsError('خطا در دریافت لیست پاسخ مهمانان. لطفاً دوباره تلاش کنید.');
    } finally {
      setRsvpsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthorized && activeTab === 'rsvps') {
      void loadRsvps();
    }
  }, [isAuthorized, activeTab, loadRsvps]);

  const isDirty = useMemo(() => {
    return JSON.stringify(draft) !== JSON.stringify(savedConfig);
  }, [draft, savedConfig]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const formatted = formatAdminAuthError(err, host, firebaseConfig.projectId);
      // Auto-fallback to redirect sign-in when popup is blocked in a top-level browser (e.g., mobile)
      if (formatted.suggestRedirect && isTopLevelWindow) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setAuthError(formatAdminAuthError(redirectErr, host, firebaseConfig.projectId));
          return;
        }
      }
      setAuthError(formatted);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignInWithRedirect = async () => {
    setSigningIn(true);
    setAuthError(null);
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      setAuthError(formatAdminAuthError(err, host, firebaseConfig.projectId));
      setSigningIn(false);
    }
  };

  const handleCopyAuthHost = async (host: string) => {
    try {
      await navigator.clipboard.writeText(host);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
    setCopiedAuthHost(true);
    window.setTimeout(() => setCopiedAuthHost(false), 2000);
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const formatSaveError = (err: unknown): string => {
    let raw = err instanceof Error ? err.message : String(err);
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed?.error) raw = parsed.error;
    } catch {
      // keep raw message
    }
    if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
      return 'دسترسی ذخیره توسط قوانین فایربیس رد شد (permission-denied). مطمئن شوید با ایمیل مدیر وارد شده‌اید.';
    }
    if (raw.includes('network-timeout') || raw.includes('unavailable') || raw.includes('offline')) {
      return 'اتصال به سرور فایربیس برقرار نشد (timeout/offline). وضعیت اینترنت یا فیلترشکن را بررسی کرده و دوباره ذخیره کنید.';
    }
    return `ذخیره‌سازی انجام نشد: ${raw}`;
  };

  const handleSave = async () => {
    if (!user || isSaving) return;
    setIsSaving(true);
    setSaveMessage(null);
    try {
      try {
        await saveInvitationConfig(draft, user.uid);
      } catch (firstErr) {
        const msg = firstErr instanceof Error ? firstErr.message : '';
        if (msg.includes('permission-denied') || msg.includes('insufficient permissions')) {
          await user.getIdToken(true);
          await saveInvitationConfig(draft, user.uid);
        } else {
          throw firstErr;
        }
      }
      hasLocalEditsRef.current = false;
      setSavedConfig(structuredClone(draft));
      setHasRemoteDoc(true);
      setSaveMessage({ type: 'success', text: 'تغییرات با موفقیت در دیتابیس ذخیره و روی کارت منتشر شد.' });
      window.setTimeout(() => setSaveMessage(null), 5000);
    } catch (err) {
      setSaveMessage({
        type: 'error',
        text: formatSaveError(err),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetToDefaults = () => {
    updateDraft(() => structuredClone(WEDDING_CONFIG));
    setConfirmReset(false);
    setSaveMessage({
      type: 'success',
      text: 'مقادیر پیش‌فرض بارگذاری شد. برای اعمال نهایی روی «ذخیره تغییرات» کلیک کنید.',
    });
  };

  const handleRestoreFromBackup = async (restoredConfig: WeddingEventConfig) => {
    if (!user) return;
    await saveInvitationConfig(restoredConfig, user.uid);
    hasLocalEditsRef.current = false;
    setDraft(structuredClone(restoredConfig));
    setSavedConfig(structuredClone(restoredConfig));
    setHasRemoteDoc(true);
  };

  const handleDeleteRsvp = async (rsvpId: string) => {
    setDeletingId(rsvpId);
    try {
      await deleteAdminRsvp(rsvpId);
      setRsvps((prev) => prev.filter((item) => item.id !== rsvpId));
      setConfirmDeleteId(null);
    } catch {
      setRsvpsError('حذف این مورد انجام نشد.');
    } finally {
      setDeletingId(null);
    }
  };

  const rsvpStats = useMemo(() => {
    const attending = rsvps.filter((r) => r.attendance === 'yes').length;
    const declined = rsvps.filter((r) => r.attendance === 'no').length;
    return { total: rsvps.length, attending, declined };
  }, [rsvps]);

  const filteredRsvps = useMemo(() => {
    const q = rsvpSearch.trim().toLowerCase();
    return rsvps.filter((item) => {
      if (rsvpFilter !== 'all' && item.attendance !== rsvpFilter) return false;
      if (!q) return true;
      return (
        item.guestName.toLowerCase().includes(q) ||
        item.memorialMessage.toLowerCase().includes(q)
      );
    });
  }, [rsvps, rsvpFilter, rsvpSearch]);

  // Updater helpers
  const updateDraft = (updater: (prev: WeddingEventConfig) => WeddingEventConfig) => {
    hasLocalEditsRef.current = true;
    setDraft(updater);
  };

  const updatePersian = <K extends keyof WeddingEventConfig['persianBack']>(
    key: K,
    value: WeddingEventConfig['persianBack'][K]
  ) => {
    updateDraft((prev) => ({
      ...prev,
      persianBack: { ...prev.persianBack, [key]: value },
    }));
  };

  const updateEnglish = <K extends keyof WeddingEventConfig['englishFront']>(
    key: K,
    value: WeddingEventConfig['englishFront'][K]
  ) => {
    updateDraft((prev) => ({
      ...prev,
      englishFront: { ...prev.englishFront, [key]: value },
    }));
  };

  const updateDateLine = (index: 0 | 1 | 2, value: string) => {
    updateDraft((prev) => {
      const nextLines: [string, string, string] = [...prev.englishFront.dateLines] as [
        string,
        string,
        string,
      ];
      nextLines[index] = value;
      return {
        ...prev,
        englishFront: { ...prev.englishFront, dateLines: nextLines },
      };
    });
  };

  const updateStamp = <K extends keyof WeddingEventConfig['stamp']>(
    key: K,
    value: WeddingEventConfig['stamp'][K]
  ) => {
    updateDraft((prev) => ({
      ...prev,
      stamp: { ...prev.stamp, [key]: value },
    }));
  };

  const updateModal = <K extends keyof WeddingEventConfig['detailsModal']>(
    key: K,
    value: WeddingEventConfig['detailsModal'][K]
  ) => {
    updateDraft((prev) => ({
      ...prev,
      detailsModal: { ...prev.detailsModal, [key]: value },
    }));
  };

  const updateCoordinate = (index: 0 | 1, raw: string) => {
    const parsed = Number(raw);
    updateDraft((prev) => {
      const next: [number, number] = [...prev.detailsModal.coordinates] as [number, number];
      next[index] = Number.isFinite(parsed) ? parsed : next[index];
      return {
        ...prev,
        detailsModal: { ...prev.detailsModal, coordinates: next },
      };
    });
  };

  const updateNavigationLink = (
    index: 0 | 1,
    field: keyof NavigationLinkSlot,
    value: string
  ) => {
    updateDraft((prev) => {
      const current = prev.detailsModal.navigationLinks ?? WEDDING_CONFIG.detailsModal.navigationLinks;
      const next = current.slice(0, 2).map((item, idx) =>
        idx === index ? { ...item, [field]: value } : { ...item }
      ) as [NavigationLinkSlot, NavigationLinkSlot];
      return {
        ...prev,
        detailsModal: { ...prev.detailsModal, navigationLinks: next },
      };
    });
  };

  const updateTheme = <K extends keyof WeddingEventConfig['theme']>(
    key: K,
    value: WeddingEventConfig['theme'][K]
  ) => {
    updateDraft((prev) => ({
      ...prev,
      theme: { ...prev.theme, [key]: value },
    }));
  };

  const applyThemePreset = (theme: WeddingEventConfig['theme']) => {
    updateDraft((prev) => ({
      ...prev,
      theme: { ...theme },
    }));
  };

  const resetTheme = () => {
    updateDraft((prev) => ({
      ...prev,
      theme: { ...WEDDING_CONFIG.theme },
    }));
  };

  const updateAsset = <K extends keyof WeddingEventConfig['assets']>(
    key: K,
    value: WeddingEventConfig['assets'][K]
  ) => {
    updateDraft((prev) => ({
      ...prev,
      assets: { ...prev.assets, [key]: value },
    }));
  };

  const resetAssets = () => {
    updateDraft((prev) => ({
      ...prev,
      assets: { ...WEDDING_CONFIG.assets },
    }));
  };

  const updateTextBlock = (id: TextBlockId, patch: Partial<TextLayoutStyle>) => {
    updateDraft((prev) => {
      const current = prev.textLayout?.[id] ?? DEFAULT_TEXT_LAYOUT[id];
      return {
        ...prev,
        textLayout: {
          ...prev.textLayout,
          [id]: { ...current, ...patch },
        },
      };
    });
  };

  const applyFontToSide = (side: 'persian' | 'english', fontId: string) => {
    const targetIds: TextBlockId[] =
      side === 'persian'
        ? ['p_bismillah', 'p_couple', 'p_family', 'p_poem', 'p_note', 'p_schedule']
        : ['e_dateRibbon', 'e_kicker', 'e_names', 'e_fullDate', 'e_address'];
    updateDraft((prev) => {
      const nextLayout = { ...prev.textLayout };
      for (const id of targetIds) {
        nextLayout[id] = { ...(nextLayout[id] ?? DEFAULT_TEXT_LAYOUT[id]), fontId };
      }
      return { ...prev, textLayout: nextLayout };
    });
  };

  const resetTextBlock = (id: TextBlockId) => {
    updateDraft((prev) => ({
      ...prev,
      textLayout: {
        ...prev.textLayout,
        [id]: { ...DEFAULT_TEXT_LAYOUT[id] },
      },
    }));
  };

  const resetAllTextLayout = () => {
    updateDraft((prev) => ({
      ...prev,
      textLayout: structuredClone(DEFAULT_TEXT_LAYOUT),
    }));
  };

  const handleExtractMapLink = () => {
    const coords = parseGoogleMapsCoordinates(mapLinkInput);
    if (!coords) {
      setMapLinkFeedback(
        'مختصات در متن واردشده پیدا نشد. لینک کامل گوگل‌مپ (دارای @lat,lng) یا مختصات عددی را وارد کنید.'
      );
      return;
    }
    updateDraft((prev) => ({
      ...prev,
      detailsModal: { ...prev.detailsModal, coordinates: coords },
    }));
    setMapLinkFeedback('مختصات گوگل‌مپ با موفقیت استخراج و روی نقشه اعمال شد.');
    window.setTimeout(() => setMapLinkFeedback(null), 4000);
  };

  // ==================== AUTH LOADING ====================
  if (authLoading) {
    return (
      <div
        dir="rtl"
        data-testid="admin-loading"
        className="flex h-full w-full items-center justify-center bg-[#f8f7f5] text-[#4c453e]"
      >
        <div className="flex items-center gap-3 text-sm font-medium">
          <Loader2 className="h-5 w-5 animate-spin text-[#9a7b3e]" />
          <span>در حال بررسی دسترسی مدیر...</span>
        </div>
      </div>
    );
  }

  // ==================== SIGN-IN GATE ====================
  if (!user) {
    return (
      <div
        dir="rtl"
        data-testid="admin-auth-gate"
        className="flex h-full w-full items-center justify-center overflow-y-auto bg-[#f8f7f5] p-5 text-[#2f2a26]"
      >
        <div className="w-full max-w-[420px] rounded-2xl border border-[#e5dfd6] bg-white p-8 shadow-[0_12px_36px_rgba(45,38,30,0.06)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#e9dfc9] bg-[#fbf8f1] text-[#9a7b3e]">
            <Lock className="h-5 w-5" />
          </div>

          <h1 className="mt-5 text-center text-[20px] font-bold text-[#2b2622]">
            پنل مدیریت دعوت‌نامه
          </h1>
          <p className="mt-2 text-center text-[13.5px] leading-relaxed text-[#6c655d]">
            برای ویرایش متن کارت‌های فارسی و انگلیسی، اطلاعات مراسم و مشاهده پاسخ مهمانان با حساب
            گوگل مدیر وارد شوید.
          </p>

          {authError && (
            <div
              role="alert"
              data-testid="admin-auth-error"
              className="mt-5 space-y-2.5 rounded-lg border border-[#efd0d0] bg-[#fdf4f4] px-3.5 py-3 text-[12.5px] leading-relaxed text-[#a33838]"
            >
              <p>{authError.message}</p>
              {authError.isUnauthorizedDomain && authError.hostname && (
                <div className="space-y-2 border-t border-[#f2dada] pt-2.5">
                  <div className="flex items-center justify-between gap-2 rounded-md bg-white/80 px-2.5 py-1.5">
                    <span dir="ltr" className="font-mono text-[12px] font-semibold text-[#2f2a26]">
                      {authError.hostname}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyAuthHost(authError.hostname!)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-[11.5px] font-semibold text-[#7d5e28] hover:bg-[#f6efe0]"
                    >
                      {copiedAuthHost ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>کپی شد</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>کپی دامنه</span>
                        </>
                      )}
                    </button>
                  </div>
                  {authError.consoleAuthSettingsUrl && (
                    <a
                      href={authError.consoleAuthSettingsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#87652c] underline underline-offset-2 hover:text-[#664b1d]"
                    >
                      <span>باز کردن تنظیمات Authorized domains در فایربیس</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            data-testid="admin-google-signin-btn"
            className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-[#9a7b3e] px-5 py-3 text-[14.5px] font-semibold text-white transition-colors hover:bg-[#866933] disabled:cursor-wait disabled:opacity-75"
          >
            {signingIn ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>در حال اتصال به گوگل...</span>
              </>
            ) : (
              <span>ورود با حساب گوگل مدیر</span>
            )}
          </button>

          {isTopLevelWindow && (
            <button
              type="button"
              onClick={handleSignInWithRedirect}
              disabled={signingIn}
              data-testid="admin-google-redirect-btn"
              className="mt-2.5 flex w-full cursor-pointer items-center justify-center rounded-xl border border-[#dfd8ce] bg-[#faf8f5] px-4 py-2.5 text-[13px] font-semibold text-[#5b534b] transition-colors hover:bg-[#f2eee7] disabled:cursor-wait disabled:opacity-65"
            >
              ورود بدون پاپ‌آپ (مناسب موبایل)
            </button>
          )}

          <div className="mt-6 border-t border-[#efeae2] pt-5 text-center">
            <a
              href={publicUrl}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#70685f] transition-colors hover:text-[#9a7b3e]"
            >
              <span>بازگشت به صفحه عمومی کارت دعوت</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  // ==================== UNAUTHORIZED ACCOUNT ====================
  if (!isAuthorized) {
    return (
      <div
        dir="rtl"
        data-testid="admin-unauthorized"
        className="flex h-full w-full items-center justify-center overflow-y-auto bg-[#f8f7f5] p-5 text-[#2f2a26]"
      >
        <div className="w-full max-w-[420px] rounded-2xl border border-[#e5dfd6] bg-white p-8 text-center shadow-[0_12px_36px_rgba(45,38,30,0.06)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#efd4d4] bg-[#fdf5f5] text-[#b44343]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-5 text-[19px] font-bold text-[#2b2622]">عدم دسترسی به پنل مدیریت</h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[#6c655d]">
            حساب <span dir="ltr" className="font-semibold text-[#2f2a26]">{user.email}</span> مجوز
            مدیریت این دعوت‌نامه را ندارد.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2f2a26] px-5 py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-[#433d37]"
            >
              <LogOut className="h-4 w-4" />
              <span>خروج و ورود با حساب دیگر</span>
            </button>
            <a
              href={publicUrl}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#dfd8ce] bg-white px-5 py-2.5 text-[13.5px] font-medium text-[#554e47] transition-colors hover:bg-[#f6f4f0]"
            >
              <span>مشاهده کارت دعوت عمومی</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  // ==================== AUTHORIZED ADMIN DASHBOARD ====================
  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'persian', label: 'روی فارسی کارت' },
    { id: 'english', label: 'پشت انگلیسی و پاکت' },
    { id: 'ceremony', label: 'اطلاعات مراسم و فرم' },
    { id: 'appearance', label: 'تصاویر و رنگ‌ها' },
    { id: 'typography', label: 'چیدمان و فونت' },
    { id: 'music', label: 'موزیک پس‌زمینه' },
    { id: 'rsvps', label: 'پاسخ مهمانان' },
    { id: 'backup', label: 'پشتیبان‌گیری' },
  ];

  return (
    <div
      dir="rtl"
      data-testid="admin-dashboard"
      className="flex h-full w-full flex-col overflow-hidden bg-[#f8f7f5] text-[#2f2a26]"
    >
      {/* Top Bar */}
      <header className="shrink-0 border-b border-[#e5dfd6] bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div>
              <h1 className="text-[16px] font-bold text-[#2b2622] sm:text-[17px]">
                پنل مدیریت کارت دعوت
              </h1>
              <p className="text-[12px] text-[#7a7269]">
                {isDirty
                  ? 'تغییرات ذخیره نشده دارید'
                  : hasRemoteDoc
                  ? 'همگام با نسخه آنلاین'
                  : 'نسخه پیش‌فرض — برای انتشار آنلاین ذخیره کنید'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {confirmReset ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-[#ebd7b0] bg-[#fcf7ec] px-2.5 py-1.5 text-[12px]">
                <span className="font-medium text-[#755926]">بازگردانی پیش‌فرض؟</span>
                <button
                  type="button"
                  onClick={handleResetToDefaults}
                  className="cursor-pointer rounded bg-[#9a7b3e] px-2 py-0.5 font-semibold text-white hover:bg-[#856832]"
                >
                  بله
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="cursor-pointer rounded px-2 py-0.5 text-[#6b645c] hover:bg-white"
                >
                  انصراف
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#dfd8ce] bg-white px-3 py-2 text-[13px] font-medium text-[#5b534b] transition-colors hover:bg-[#f5f2ec]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">پیش‌فرض</span>
              </button>
            )}

            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="admin-view-card-link"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd8ce] bg-white px-3 py-2 text-[13px] font-medium text-[#5b534b] transition-colors hover:bg-[#f5f2ec]"
            >
              <span>مشاهده کارت</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              data-testid="admin-save-btn"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#9a7b3e] px-4 py-2 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#866933] disabled:cursor-wait disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{isSaving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              title={`خروج (${user.email ?? ''})`}
              aria-label="خروج از حساب مدیر"
              className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-[#dfd8ce] bg-white p-2 text-[#6b645c] transition-colors hover:bg-[#f5f2ec] hover:text-[#2b2622]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-[1280px] overflow-x-auto px-4 sm:px-6">
          <nav aria-label="بخش‌های پنل مدیریت" className="flex gap-6 border-t border-[#f1ede7]">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id === 'persian') setPreviewFlipped(false);
                    if (tab.id === 'english') setPreviewFlipped(true);
                  }}
                  className={`relative shrink-0 cursor-pointer border-b-2 py-3 text-[13.5px] font-semibold transition-colors ${
                    active
                      ? 'border-[#9a7b3e] text-[#2b2622]'
                      : 'border-transparent text-[#7a7269] hover:text-[#3d3732]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Always-Visible Save Status Banner inside Sticky Header */}
        {saveMessage && (
          <div
            role="status"
            className={`border-t px-4 py-2.5 text-[13px] font-medium sm:px-6 ${
              saveMessage.type === 'success'
                ? 'border-[#c8dfc9] bg-[#f1f8f1] text-[#2e5831]'
                : 'border-[#efd0d0] bg-[#fdf4f4] text-[#a33838]'
            }`}
          >
            <div className="mx-auto flex max-w-[1280px] items-center gap-2">
              {saveMessage.type === 'success' && <Check className="h-4 w-4 shrink-0" />}
              <span>{saveMessage.text}</span>
            </div>
          </div>
        )}
      </header>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6">

          {activeTab === 'typography' ? (
            <AdminTypographyTab
              draft={draft}
              customFonts={media.fonts}
              uid={user.uid}
              onUpdateBlock={updateTextBlock}
              onApplyFontToSide={applyFontToSide}
              onResetBlock={resetTextBlock}
              onResetAllLayout={resetAllTextLayout}
            />
          ) : activeTab === 'music' ? (
            <AdminMusicTab music={media.music} uid={user.uid} />
          ) : activeTab === 'backup' ? (
            <AdminBackupTab
              draft={draft}
              music={media.music}
              customFonts={media.fonts}
              uid={user.uid}
              onRestoreConfig={handleRestoreFromBackup}
            />
          ) : activeTab === 'rsvps' ? (
            /* ==================== GUEST RSVPS ==================== */
            <section className="space-y-5">
              {/* Summary Metrics */}
              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                <div className="rounded-xl border border-[#e5dfd6] bg-white p-4 sm:p-5">
                  <div className="text-[12.5px] font-medium text-[#7b736a]">کل پاسخ‌ها</div>
                  <div className="mt-1.5 text-[24px] font-extrabold text-[#2b2622] tabular-nums">
                    {toPersianDigits(rsvpStats.total)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#e5dfd6] bg-white p-4 sm:p-5">
                  <div className="text-[12.5px] font-medium text-[#4f7c52]">شرکت می‌کنند</div>
                  <div className="mt-1.5 text-[24px] font-extrabold text-[#3d6b40] tabular-nums">
                    {toPersianDigits(rsvpStats.attending)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#e5dfd6] bg-white p-4 sm:p-5">
                  <div className="text-[12.5px] font-medium text-[#8b635c]">شرکت نمی‌کنند</div>
                  <div className="mt-1.5 text-[24px] font-extrabold text-[#7d524a] tabular-nums">
                    {toPersianDigits(rsvpStats.declined)}
                  </div>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5dfd6] bg-white p-4">
                <div className="relative min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c9389]" />
                  <input
                    type="text"
                    value={rsvpSearch}
                    onChange={(e) => setRsvpSearch(e.target.value)}
                    placeholder="جستجو در نام مهمان یا پیام یادبود..."
                    className="w-full rounded-lg border border-[#dfd8ce] bg-[#faf9f7] py-2 pl-3 pr-9 text-[13.5px] text-[#2e2925] placeholder:text-[#9c9389] focus:border-[#9a7b3e] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  {(
                    [
                      { id: 'all', label: 'همه' },
                      { id: 'yes', label: 'شرکت می‌کنند' },
                      { id: 'no', label: 'شرکت نمی‌کنند' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setRsvpFilter(item.id)}
                      className={`cursor-pointer rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                        rsvpFilter === item.id
                          ? 'border-[#9a7b3e] bg-[#fbf7ee] text-[#7b602d]'
                          : 'border-[#e5dfd6] bg-white text-[#6a625a] hover:bg-[#f6f4f0]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => void loadRsvps()}
                    disabled={rsvpsLoading}
                    aria-label="به‌روزرسانی لیست"
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#e5dfd6] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#5c544c] hover:bg-[#f6f4f0]"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${rsvpsLoading ? 'animate-spin' : ''}`} />
                    <span>به‌روزرسانی</span>
                  </button>
                </div>
              </div>

              {rsvpsError && (
                <div className="rounded-xl border border-[#efd0d0] bg-[#fdf4f4] px-4 py-3 text-[13px] text-[#a33838]">
                  {rsvpsError}
                </div>
              )}

              {/* RSVP List */}
              <div className="overflow-hidden rounded-xl border border-[#e5dfd6] bg-white">
                {rsvpsLoading ? (
                  <div className="flex items-center justify-center gap-2 py-12 text-[13.5px] text-[#7a7269]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#9a7b3e]" />
                    <span>در حال دریافت پاسخ مهمانان...</span>
                  </div>
                ) : filteredRsvps.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <Users className="h-8 w-8 text-[#c2b8aa]" />
                    <p className="mt-3 text-[14px] font-semibold text-[#5b534b]">
                      هنوز پاسخی در این بخش ثبت نشده است
                    </p>
                    <p className="mt-1 text-[12.5px] text-[#8a8279]">
                      پاسخ مهمانانی که فرم اطلاعات مراسم را ثبت کنند در اینجا نمایش داده می‌شود.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-[#efeae2]">
                    {filteredRsvps.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-start"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-[14.5px] font-bold text-[#2b2622]">
                              {item.guestName}
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[11.5px] font-semibold ${
                                item.attendance === 'yes'
                                  ? 'bg-[#edf5ed] text-[#3a6b3d]'
                                  : 'bg-[#f8eeee] text-[#8e4747]'
                              }`}
                            >
                              {item.attendance === 'yes' ? 'شرکت می‌کند' : 'شرکت نمی‌کند'}
                            </span>
                            <span className="text-[12px] text-[#8d857b]">
                              {item.createdAtMs
                                ? new Date(item.createdAtMs).toLocaleDateString('fa-IR', {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : item.submittedTimeLabel}
                            </span>
                          </div>
                          {item.memorialMessage && (
                            <p className="text-[13.5px] leading-relaxed text-[#58514a]">
                              {item.memorialMessage}
                            </p>
                          )}
                        </div>

                        <div className="shrink-0">
                          {confirmDeleteId === item.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingId === item.id}
                                onClick={() => void handleDeleteRsvp(item.id)}
                                className="cursor-pointer rounded-md bg-[#b94444] px-2.5 py-1 text-[12px] font-semibold text-white hover:bg-[#9f3838]"
                              >
                                {deletingId === item.id ? '...' : 'حذف نهایی'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="cursor-pointer rounded-md border border-[#dfd8ce] px-2.5 py-1 text-[12px] text-[#665f57] hover:bg-[#f6f4f0]"
                              >
                                لغو
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-[12px] font-medium text-[#8a8178] transition-colors hover:bg-[#fdf2f2] hover:text-[#b44343]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>حذف</span>
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ) : (
            /* ==================== TABS 1-3: FORM + STICKY LIVE PREVIEW ==================== */
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
              {/* Left (RTL Right): Form Sections */}
              <div className="space-y-5">
                {activeTab === 'persian' && (
                  <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
                    <h2 className="text-[15.5px] font-bold text-[#2b2622]">
                      محتوای روی فارسی کارت دعوت
                    </h2>
                    <p className="mt-1 text-[12.5px] text-[#7c746b]">
                      این صفحه بلافاصله پس از باز شدن پاکت نمایش داده می‌شود.
                    </p>

                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FieldInput
                        label="عبارت بالای کارت"
                        value={draft.persianBack.bismillah}
                        onChange={(v) => updatePersian('bismillah', v)}
                        maxLength={120}
                      />
                      <FieldInput
                        label="نام عروس و داماد (فارسی)"
                        value={draft.persianBack.coupleNames}
                        onChange={(v) => updatePersian('coupleNames', v)}
                        maxLength={120}
                      />
                      <div className="sm:col-span-2">
                        <FieldInput
                          label="نام خانوادگی‌ها"
                          value={draft.persianBack.familyNames}
                          onChange={(v) => updatePersian('familyNames', v)}
                          maxLength={140}
                        />
                      </div>
                      <FieldInput
                        label="مصرع اول شعر"
                        value={draft.persianBack.poemLine1}
                        onChange={(v) => updatePersian('poemLine1', v)}
                        maxLength={180}
                      />
                      <FieldInput
                        label="مصرع دوم شعر"
                        value={draft.persianBack.poemLine2}
                        onChange={(v) => updatePersian('poemLine2', v)}
                        maxLength={180}
                      />
                      <div className="sm:col-span-2">
                        <FieldInput
                          label="متن دعوت‌نامه"
                          value={draft.persianBack.invitationNote}
                          onChange={(v) => updatePersian('invitationNote', v)}
                          maxLength={220}
                        />
                      </div>
                      <FieldInput
                        label="روز هفته"
                        value={draft.persianBack.dayOfWeek}
                        onChange={(v) => updatePersian('dayOfWeek', v)}
                        maxLength={60}
                      />
                      <FieldInput
                        label="عدد روز (شمسی)"
                        value={draft.persianBack.jalaliDay}
                        onChange={(v) => updatePersian('jalaliDay', v)}
                        maxLength={20}
                      />
                      <FieldInput
                        label="ماه و سال (شمسی)"
                        value={draft.persianBack.jalaliMonthYear}
                        onChange={(v) => updatePersian('jalaliMonthYear', v)}
                        maxLength={60}
                      />
                      <FieldInput
                        label="ساعت شروع مراسم"
                        value={draft.persianBack.timeLabel}
                        onChange={(v) => updatePersian('timeLabel', v)}
                        maxLength={60}
                      />
                      <div className="sm:col-span-2">
                        <FieldInput
                          label="نام تالار / محل برگزاری (روی کارت)"
                          value={draft.persianBack.venueName}
                          onChange={(v) => updatePersian('venueName', v)}
                          maxLength={140}
                        />
                      </div>
                    </div>
                  </section>
                )}

                {activeTab === 'english' && (
                  <>
                    <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
                      <h2 className="text-[15.5px] font-bold text-[#2b2622]">
                        محتوای پشت انگلیسی کارت
                      </h2>
                      <p className="mt-1 text-[12.5px] text-[#7c746b]">
                        با لمس کارت یا دکمه چرخش، این صفحه نمایش داده می‌شود.
                      </p>

                      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <FieldInput
                            label="متن بالای نام‌ها (Kicker)"
                            dir="ltr"
                            value={draft.englishFront.kicker}
                            onChange={(v) => updateEnglish('kicker', v)}
                            maxLength={120}
                          />
                        </div>
                        <FieldInput
                          label="نام اول (انگلیسی)"
                          dir="ltr"
                          value={draft.englishFront.brideName}
                          onChange={(v) => updateEnglish('brideName', v)}
                          maxLength={80}
                        />
                        <FieldInput
                          label="نام دوم (انگلیسی)"
                          dir="ltr"
                          value={draft.englishFront.groomName}
                          onChange={(v) => updateEnglish('groomName', v)}
                          maxLength={80}
                        />

                        <div className="sm:col-span-2">
                          <span className="mb-1.5 block text-[13px] font-semibold text-[#474039]">
                            نوار عمودی تاریخ بالای کارت (۳ عدد)
                          </span>
                          <div dir="ltr" className="grid grid-cols-3 gap-3">
                            <input
                              type="text"
                              maxLength={10}
                              value={draft.englishFront.dateLines[0]}
                              onChange={(e) => updateDateLine(0, e.target.value)}
                              placeholder="12"
                              className="w-full rounded-lg border border-[#dfd8ce] bg-white px-3 py-2 text-center text-[14px] tabular-nums focus:border-[#9a7b3e] focus:outline-none"
                            />
                            <input
                              type="text"
                              maxLength={10}
                              value={draft.englishFront.dateLines[1]}
                              onChange={(e) => updateDateLine(1, e.target.value)}
                              placeholder="04"
                              className="w-full rounded-lg border border-[#dfd8ce] bg-white px-3 py-2 text-center text-[14px] tabular-nums focus:border-[#9a7b3e] focus:outline-none"
                            />
                            <input
                              type="text"
                              maxLength={10}
                              value={draft.englishFront.dateLines[2]}
                              onChange={(e) => updateDateLine(2, e.target.value)}
                              placeholder="26"
                              className="w-full rounded-lg border border-[#dfd8ce] bg-white px-3 py-2 text-center text-[14px] tabular-nums focus:border-[#9a7b3e] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <FieldInput
                            label="تاریخ کامل انگلیسی"
                            dir="ltr"
                            value={draft.englishFront.fullDate}
                            onChange={(v) => updateEnglish('fullDate', v)}
                            maxLength={120}
                          />
                        </div>
                        <FieldInput
                          label="خط اول آدرس انگلیسی"
                          dir="ltr"
                          value={draft.englishFront.addressLine1}
                          onChange={(v) => updateEnglish('addressLine1', v)}
                          maxLength={160}
                        />
                        <FieldInput
                          label="خط دوم آدرس انگلیسی"
                          dir="ltr"
                          value={draft.englishFront.addressLine2}
                          onChange={(v) => updateEnglish('addressLine2', v)}
                          maxLength={160}
                        />
                      </div>
                    </section>

                    <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
                      <h2 className="text-[15.5px] font-bold text-[#2b2622]">
                        تنظیمات پاکت، تمبر و عنوان صفحه
                      </h2>
                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <FieldInput
                          label="عنوان صفحه و تقویم"
                          value={draft.title}
                          onChange={(v) => updateDraft((prev) => ({ ...prev, title: v }))}
                          maxLength={140}
                        />
                        <label className="block space-y-1.5">
                          <span className="block text-[13px] font-semibold text-[#474039]">
                            چرخش خودکار کارت (ثانیه)
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={60}
                            value={draft.autoFlipSeconds}
                            onChange={(e) =>
                              updateDraft((prev) => ({
                                ...prev,
                                autoFlipSeconds: Math.max(
                                  0,
                                  Math.min(60, Number(e.target.value) || 0)
                                ),
                              }))
                            }
                            className="w-full rounded-lg border border-[#dfd8ce] bg-white px-3.5 py-2.5 text-[14px] text-[#2e2925] tabular-nums focus:border-[#9a7b3e] focus:outline-none"
                          />
                          <span className="block text-[11.5px] text-[#837b71]">
                            عدد ۰ چرخش خودکار را غیرفعال می‌کند.
                          </span>
                        </label>
                        <FieldInput
                          label="خط اول تمبر پاکت"
                          dir="ltr"
                          value={draft.stamp.line1}
                          onChange={(v) => updateStamp('line1', v)}
                          maxLength={40}
                        />
                        <FieldInput
                          label="خط دوم تمبر پاکت"
                          dir="ltr"
                          value={draft.stamp.line2}
                          onChange={(v) => updateStamp('line2', v)}
                          maxLength={40}
                        />
                        <div className="sm:col-span-2">
                          <FieldInput
                            label="متن پایین تمبر"
                            value={draft.stamp.footer}
                            onChange={(v) => updateStamp('footer', v)}
                            maxLength={40}
                          />
                        </div>
                      </div>
                    </section>
                  </>
                )}

                {activeTab === 'ceremony' && (
                  <>
                    <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
                      <h2 className="text-[15.5px] font-bold text-[#2b2622]">
                        سربرگ، متن خوش‌آمدگویی و شمارش معکوس
                      </h2>
                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <FieldInput
                          label="عنوان پنجره اطلاعات مراسم"
                          value={draft.detailsModal.title}
                          onChange={(v) => updateModal('title', v)}
                          maxLength={80}
                        />
                        <FieldInput
                          label="عنوان بخش شمارش معکوس"
                          value={draft.detailsModal.countdownTitle}
                          onChange={(v) => updateModal('countdownTitle', v)}
                          maxLength={80}
                        />
                        <FieldInput
                          label="خط اول خوش‌آمدگویی"
                          value={draft.detailsModal.welcomeLine1}
                          onChange={(v) => updateModal('welcomeLine1', v)}
                          maxLength={200}
                        />
                        <FieldInput
                          label="خط دوم خوش‌آمدگویی"
                          value={draft.detailsModal.welcomeLine2}
                          onChange={(v) => updateModal('welcomeLine2', v)}
                          maxLength={200}
                        />
                        <label className="block space-y-1.5">
                          <span className="block text-[13px] font-semibold text-[#474039]">
                            تاریخ و ساعت دقیق مراسم (شمارش معکوس و تقویم)
                          </span>
                          <input
                            type="datetime-local"
                            dir="ltr"
                            value={toDatetimeLocalValue(draft.detailsModal.eventTargetIso)}
                            onChange={(e) =>
                              updateModal('eventTargetIso', fromDatetimeLocalValue(e.target.value))
                            }
                            className="w-full rounded-lg border border-[#dfd8ce] bg-white px-3.5 py-2.5 text-[14px] text-[#2e2925] tabular-nums focus:border-[#9a7b3e] focus:outline-none"
                          />
                        </label>
                        <label className="block space-y-1.5">
                          <span className="block text-[13px] font-semibold text-[#474039]">
                            مدت مراسم در تقویم (ساعت)
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={48}
                            value={draft.detailsModal.eventDurationHours}
                            onChange={(e) =>
                              updateModal(
                                'eventDurationHours',
                                Math.max(1, Math.min(48, Number(e.target.value) || 1))
                              )
                            }
                            className="w-full rounded-lg border border-[#dfd8ce] bg-white px-3.5 py-2.5 text-[14px] text-[#2e2925] tabular-nums focus:border-[#9a7b3e] focus:outline-none"
                          />
                        </label>
                      </div>
                    </section>

                    <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
                      <h2 className="text-[15.5px] font-bold text-[#2b2622]">
                        موقعیت مکانی و لینک‌های مسیریابی
                      </h2>
                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <FieldInput
                          label="عنوان بخش موقعیت مکانی"
                          value={draft.detailsModal.locationTitle}
                          onChange={(v) => updateModal('locationTitle', v)}
                          maxLength={80}
                        />
                        <div className="sm:col-span-2">
                          <FieldInput
                            label="آدرس رستوران"
                            value={draft.detailsModal.address}
                            onChange={(v) => updateModal('address', v)}
                            placeholder="مثلاً: دزفول، بلوار جمهوری اسلامی، بین ابوریحان و ۲۲ بهمن"
                            maxLength={300}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <FieldInput
                            label="آدرس باغ"
                            value={draft.detailsModal.gardenAddress}
                            onChange={(v) => updateModal('gardenAddress', v)}
                            placeholder="مثلاً: جاده شمس‌آباد، بعد از ترمینال مسافربری، نبش کوچه باغ"
                            maxLength={300}
                          />
                        </div>
                        <label className="block space-y-1.5">
                          <span className="block text-[13px] font-semibold text-[#474039]">
                            عرض جغرافیایی (Latitude)
                          </span>
                          <input
                            type="number"
                            step="any"
                            dir="ltr"
                            value={draft.detailsModal.coordinates[0]}
                            onChange={(e) => updateCoordinate(0, e.target.value)}
                            className="w-full rounded-lg border border-[#dfd8ce] bg-white px-3.5 py-2.5 text-[14px] tabular-nums focus:border-[#9a7b3e] focus:outline-none"
                          />
                        </label>
                        <label className="block space-y-1.5">
                          <span className="block text-[13px] font-semibold text-[#474039]">
                            طول جغرافیایی (Longitude)
                          </span>
                          <input
                            type="number"
                            step="any"
                            dir="ltr"
                            value={draft.detailsModal.coordinates[1]}
                            onChange={(e) => updateCoordinate(1, e.target.value)}
                            className="w-full rounded-lg border border-[#dfd8ce] bg-white px-3.5 py-2.5 text-[14px] tabular-nums focus:border-[#9a7b3e] focus:outline-none"
                          />
                        </label>

                        {/* Quick Google Maps Link Extractor */}
                        <div className="sm:col-span-2 rounded-lg border border-[#ece6dd] bg-[#faf9f7] p-3.5">
                          <span className="block text-[12.5px] font-semibold text-[#474039]">
                            استخراج سریع مختصات از لینک گوگل‌مپ
                          </span>
                          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                            <input
                              type="text"
                              dir="ltr"
                              value={mapLinkInput}
                              onChange={(e) => setMapLinkInput(e.target.value)}
                              placeholder="https://www.google.com/maps/@35.7000,51.3380,16z  یا  35.7000, 51.3380"
                              className="flex-1 rounded-lg border border-[#dfd8ce] bg-white px-3 py-2 text-[13px] text-[#2e2925] placeholder:text-[#a69e94] focus:border-[#9a7b3e] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={handleExtractMapLink}
                              className="shrink-0 cursor-pointer rounded-lg bg-[#9a7b3e] px-3.5 py-2 text-[12.5px] font-semibold text-white hover:bg-[#866933]"
                            >
                              اعمال روی نقشه
                            </button>
                          </div>
                          {mapLinkFeedback && (
                            <p className="mt-1.5 text-[12px] font-medium text-[#6f5a2d]">
                              {mapLinkFeedback}
                            </p>
                          )}
                        </div>

                        {/* 2 Separate Custom Navigation Link Slots (Google Maps & Neshan) */}
                        <div className="sm:col-span-2 space-y-3 rounded-xl border border-[#e6dfd4] bg-[#fcfbf8] p-4">
                          <div>
                            <h3 className="text-[13.5px] font-bold text-[#2b2622]">
                              لینک‌های مسیریابی جداگانه (۲ جایگاه)
                            </h3>
                            <p className="mt-1 text-[12px] leading-relaxed text-[#7c746b]">
                              لینک هر مسیریاب (گوگل‌مپ و نشان) را در کادر مربوطه وارد کنید تا دکمه آن
                              مستقیماً به همان لینک مسیریابی کند. در صورت خالی بودن هر لینک، به‌صورت
                              خودکار از مختصات نقشه بالا استفاده می‌شود.
                            </p>
                          </div>

                          <div className="space-y-3">
                            {(
                              [
                                {
                                  idx: 0 as const,
                                  title: 'جایگاه مسیریابی ۱ (گوگل‌مپ)',
                                  labelPlaceholder: 'مثلاً: گوگل‌مپ',
                                  urlPlaceholder: 'https://maps.app.goo.gl/...',
                                },
                                {
                                  idx: 1 as const,
                                  title: 'جایگاه مسیریابی ۲ (نشان)',
                                  labelPlaceholder: 'مثلاً: نشان',
                                  urlPlaceholder: 'https://nshn.ir/...',
                                },
                              ] as const
                            ).map((slotMeta) => {
                              const slot =
                                draft.detailsModal.navigationLinks?.[slotMeta.idx] ??
                                WEDDING_CONFIG.detailsModal.navigationLinks[slotMeta.idx];
                              const rawUrl = slot.url.trim();
                              const sanitizedPreviewUrl = rawUrl ? sanitizeNavigationUrl(rawUrl) : '';
                              const hasInvalidUrl = Boolean(rawUrl && !sanitizedPreviewUrl);

                              return (
                                <div
                                  key={slotMeta.idx}
                                  className="rounded-lg border border-[#ebe5dc] bg-white p-3"
                                >
                                  <div className="mb-2 flex items-center justify-between gap-2">
                                    <span className="text-[12.5px] font-bold text-[#4a433c]">
                                      {slotMeta.title}
                                    </span>
                                    {sanitizedPreviewUrl && (
                                      <a
                                        href={sanitizedPreviewUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#8c6e32] hover:underline"
                                      >
                                        <span>تست لینک</span>
                                        <ExternalLink className="h-3 w-3" />
                                      </a>
                                    )}
                                  </div>

                                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[170px_minmax(0,1fr)]">
                                    <label className="block space-y-1">
                                      <span className="block text-[11.5px] font-medium text-[#6f675e]">
                                        عنوان دکمه
                                      </span>
                                      <input
                                        type="text"
                                        maxLength={60}
                                        data-testid={`admin-nav-label-${slotMeta.idx}`}
                                        value={slot.label}
                                        placeholder={slotMeta.labelPlaceholder}
                                        onChange={(e) =>
                                          updateNavigationLink(slotMeta.idx, 'label', e.target.value)
                                        }
                                        className="w-full rounded-lg border border-[#dfd8ce] bg-white px-3 py-2 text-[13px] text-[#2e2925] placeholder:text-[#a69e94] focus:border-[#9a7b3e] focus:outline-none"
                                      />
                                    </label>

                                    <label className="block space-y-1">
                                      <span className="block text-[11.5px] font-medium text-[#6f675e]">
                                        لینک مسیریابی
                                      </span>
                                      <input
                                        type="url"
                                        dir="ltr"
                                        maxLength={600}
                                        data-testid={`admin-nav-url-${slotMeta.idx}`}
                                        value={slot.url}
                                        placeholder={slotMeta.urlPlaceholder}
                                        onChange={(e) =>
                                          updateNavigationLink(slotMeta.idx, 'url', e.target.value)
                                        }
                                        className={`w-full rounded-lg border bg-white px-3 py-2 text-[13px] text-[#2e2925] placeholder:text-[#a69e94] focus:outline-none ${
                                          hasInvalidUrl
                                            ? 'border-[#d65a5a] focus:border-[#d65a5a]'
                                            : 'border-[#dfd8ce] focus:border-[#9a7b3e]'
                                        }`}
                                      />
                                    </label>
                                  </div>

                                  {hasInvalidUrl && (
                                    <p className="mt-1.5 text-[11.5px] font-medium text-[#b94444]">
                                      فرمت لینک معتبر نیست؛ لطفاً لینک کامل (مثلاً با https://) وارد
                                      کنید.
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </section>

                    <section className="rounded-xl border border-[#e5dfd6] bg-white p-5 sm:p-6">
                      <h2 className="text-[15.5px] font-bold text-[#2b2622]">
                        متن‌های فرم اعلام حضور و دفترچه یادبود
                      </h2>
                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <FieldInput
                          label="سؤال نام مهمان"
                          value={draft.detailsModal.nameQuestion}
                          onChange={(v) => updateModal('nameQuestion', v)}
                          maxLength={140}
                        />
                        <FieldInput
                          label="سؤال حضور در مراسم"
                          value={draft.detailsModal.attendanceQuestion}
                          onChange={(v) => updateModal('attendanceQuestion', v)}
                          maxLength={140}
                        />
                        <FieldInput
                          label="گزینه بله"
                          value={draft.detailsModal.attendYesLabel}
                          onChange={(v) => updateModal('attendYesLabel', v)}
                          maxLength={80}
                        />
                        <FieldInput
                          label="گزینه خیر"
                          value={draft.detailsModal.attendNoLabel}
                          onChange={(v) => updateModal('attendNoLabel', v)}
                          maxLength={80}
                        />
                        <FieldInput
                          label="عنوان بخش یادبود"
                          value={draft.detailsModal.memorialQuestion}
                          onChange={(v) => updateModal('memorialQuestion', v)}
                          maxLength={140}
                        />
                        <FieldInput
                          label="متن راهنمای کادر پیام"
                          value={draft.detailsModal.memorialPlaceholder}
                          onChange={(v) => updateModal('memorialPlaceholder', v)}
                          maxLength={140}
                        />
                        <FieldInput
                          label="متن دکمه ثبت"
                          value={draft.detailsModal.submitLabel}
                          onChange={(v) => updateModal('submitLabel', v)}
                          maxLength={60}
                        />
                        <FieldInput
                          label="متن دکمه ثبت پاسخ جدید"
                          value={draft.detailsModal.submitNewLabel}
                          onChange={(v) => updateModal('submitNewLabel', v)}
                          maxLength={60}
                        />
                        <div className="sm:col-span-2">
                          <FieldInput
                            label="پیام موفقیت پس از ثبت"
                            value={draft.detailsModal.successMessage}
                            onChange={(v) => updateModal('successMessage', v)}
                            maxLength={140}
                          />
                        </div>
                      </div>
                    </section>
                  </>
                )}
                {activeTab === 'appearance' && (
                  <AdminAppearanceTab
                    draft={draft}
                    onUpdateTheme={updateTheme}
                    onApplyThemePreset={applyThemePreset}
                    onResetTheme={resetTheme}
                    onUpdateAsset={updateAsset}
                    onResetAssets={resetAssets}
                  />
                )}
              </div>

              {/* Sticky Live Card Preview Column */}
              <aside className="space-y-4 lg:sticky lg:top-6">
                <div className="rounded-xl border border-[#e5dfd6] bg-white p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-[13.5px] font-bold text-[#2b2622]">
                      پیش‌نمایش زنده کارت
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewFlipped((prev) => !prev)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#dfd8ce] bg-[#faf9f7] px-2.5 py-1 text-[12px] font-semibold text-[#5a5249] transition-colors hover:bg-[#f2eee7]"
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" />
                      <span>{previewFlipped ? 'روی فارسی' : 'پشت انگلیسی'}</span>
                    </button>
                  </div>

                  <div
                    style={{
                      backgroundColor: draft.theme.stageBg,
                      backgroundImage: `url(${draft.assets.bridalLaceBg})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                    className="flex justify-center rounded-lg py-4"
                  >
                    <InvitationCard
                      config={draft}
                      width={260}
                      height={370}
                      isFlipped={previewFlipped}
                      interactive={true}
                      customFonts={media.fonts}
                      onFlip={() => setPreviewFlipped((prev) => !prev)}
                    />
                  </div>

                  {activeTab === 'appearance' && (
                    <div className="mt-3 space-y-2.5 border-t border-[#efeae2] pt-3">
                      <div className="text-[12px] font-bold text-[#4a433c]">
                        پیش‌نمایش پاکت، مهر و دکمه‌ها
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="overflow-hidden rounded-lg border border-[#e5dfd6] text-center">
                          <div
                            className="h-12 w-full bg-cover bg-center"
                            style={{ backgroundImage: `url(${draft.assets.parchmentMarble})` }}
                          />
                          <div className="bg-[#faf8f5] py-1 text-[10.5px] text-[#6b635a]">
                            روی پاکت
                          </div>
                        </div>
                        <div className="overflow-hidden rounded-lg border border-[#e5dfd6] text-center">
                          <div
                            className="h-12 w-full bg-cover bg-center"
                            style={{ backgroundImage: `url(${draft.assets.champagneLining})` }}
                          />
                          <div className="bg-[#faf8f5] py-1 text-[10.5px] text-[#6b635a]">
                            آستر داخلی
                          </div>
                        </div>
                        <div className="overflow-hidden rounded-lg border border-[#e5dfd6] text-center">
                          <div
                            className="flex h-12 w-full items-center justify-center bg-cover bg-center p-1"
                            style={{ backgroundImage: `url(${draft.assets.parchmentMarble})` }}
                          >
                            <img
                              src={draft.assets.goldenWaxSeal}
                              alt="مهر موم"
                              className="h-9 w-9 object-contain"
                            />
                          </div>
                          <div className="bg-[#faf8f5] py-1 text-[10.5px] text-[#6b635a]">
                            مهر موم
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-[#e5dfd6] p-2" style={{ backgroundColor: draft.theme.modalBg }}>
                        <span
                          className="rounded-full px-3 py-1 text-[11px] font-bold text-white"
                          style={{ backgroundColor: draft.theme.modalAccent }}
                        >
                          دکمه ثبت فرم
                        </span>
                        <span
                          className="rounded-full border border-black/10 px-3 py-1 text-[11px] font-semibold"
                          style={{
                            backgroundColor: draft.theme.controlsBg,
                            color: draft.theme.controlsText,
                          }}
                        >
                          اطلاعات مراسم
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Subdomain & Hidden Access Reference */}
                <div className="rounded-xl border border-[#e5dfd6] bg-white p-4 text-[12.5px] leading-relaxed text-[#6b645c]">
                  <div className="font-bold text-[#3a342e]">آدرس دسترسی خصوصی مدیر</div>
                  <p className="mt-1">
                    این پنل هیچ دکمه‌ای در صفحه عمومی ندارد و فقط از طریق ساب‌دامین یا مسیر اختصاصی
                    باز می‌شود:
                  </p>
                  <div
                    dir="ltr"
                    className="mt-2 space-y-1 rounded-lg bg-[#f6f4f0] px-3 py-2 font-mono text-[11.5px] text-[#3d3731]"
                  >
                    <div>https://mkpostal.ir/mk-admin</div>
                    <div>https://admin.mkpostal.ir</div>
                    <div>https://mkpostal.ir/#/mk-admin</div>
                  </div>
                </div>
              </aside>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
