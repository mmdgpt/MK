import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  Minus,
  Navigation,
  Plus,
  X,
} from 'lucide-react';
import { WeddingEventConfig } from '../data/weddingConfig';
import {
  buildCalendarLinks,
  calculateCountdown,
  CountdownParts,
  toPersianDigits,
  validateRsvpForm,
} from '../utils/countdown';

export interface SavedRsvpEntry {
  id: string;
  guestName: string;
  attendance: 'yes' | 'no';
  memorialMessage: string;
  submittedAt: string;
}

interface CeremonyModalProps {
  config: WeddingEventConfig;
  open: boolean;
  onClose: () => void;
  savedEntries: SavedRsvpEntry[];
  onSaveEntry: (entry: SavedRsvpEntry) => Promise<void> | void;
}

/** Delicate hand-drawn gold heart flourish matching Digipostal widget divider #10 */
function HeartFlourishDivider({ color }: { color: string }) {
  return (
    <div aria-hidden="true" className="my-7 flex w-full items-center justify-center px-2">
      <svg viewBox="0 0 360 54" fill="none" className="h-12 w-full max-w-[340px]">
        <path
          d="M22 44 C10 44, 6 31, 14 23 C25 12, 52 17, 88 29 C124 41, 156 41, 178 30 C193 22, 198 11, 190 6 C182 1, 174 8, 179 18 C184 8, 176 1, 168 6 C160 11, 165 22, 180 30 C202 41, 234 41, 270 29 C306 17, 333 12, 344 23 C352 31, 348 44, 336 44 C327 44, 323 36, 329 31 C334 27, 341 31, 339 37"
          stroke={color}
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M22 44 C31 44, 35 36, 29 31 C24 27, 17 31, 19 37"
          stroke={color}
          strokeWidth="1.65"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

/** Gold minimalist line with open circles at ends & center (Digipostal widget divider #2) */
function DotLineDivider({ color }: { color: string }) {
  return (
    <div aria-hidden="true" className="my-7 flex w-full items-center justify-center px-3">
      <svg viewBox="0 0 340 20" fill="none" className="h-5 w-full max-w-[330px]">
        <circle cx="8" cy="10" r="3.5" stroke={color} strokeWidth="1.6" />
        <line x1="12" y1="10" x2="162" y2="10" stroke={color} strokeWidth="1.5" />
        <circle cx="170" cy="10" r="6" stroke={color} strokeWidth="1.8" />
        <line x1="178" y1="10" x2="328" y2="10" stroke={color} strokeWidth="1.5" />
        <circle cx="332" cy="10" r="3.5" stroke={color} strokeWidth="1.6" />
      </svg>
    </div>
  );
}

/** Animated checkmark SVG matching preview-v27 keyframes */
function AnimatedSuccessCheck({ accentColor }: { accentColor: string }) {
  return (
    <svg width="96" height="96" viewBox="0 0 133 133" className="mx-auto">
      <g className="svg-check-group" fill="none" fillRule="evenodd">
        <circle fill={accentColor} cx="66.5" cy="66.5" r="54.5" />
        <circle className="svg-check-white-circle" fill="#FFFFFF" cx="66.5" cy="66.5" r="55.5" />
        <circle
          className="svg-check-outline"
          stroke={accentColor}
          strokeWidth="4"
          cx="66.5"
          cy="66.5"
          r="54.5"
        />
        <polyline
          className="svg-check-tick"
          stroke="#FFFFFF"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points="41 70 56 85 92 49"
        />
      </g>
    </svg>
  );
}

/** Stylized Tehran Azadi Square map matching ref-details-1.png with interactive zoom */
function AzadiVenueMap({ zoom }: { zoom: number }) {
  return (
    <div className="relative h-[196px] w-full overflow-hidden rounded-xl border border-[#e5e2dc] bg-[#e9e8dc]">
      <svg
        viewBox="0 0 420 220"
        preserveAspectRatio="xMidYMid slice"
        style={{
          transform: `scale(${zoom})`,
          transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className="h-full w-full"
      >
        {/* Urban base blocks */}
        <rect width="420" height="220" fill="#efeee4" />
        {/* Surrounding green park patches */}
        <ellipse cx="210" cy="120" rx="154" ry="86" fill="#d4ebae" />
        <ellipse cx="210" cy="120" rx="126" ry="67" fill="#bfe28f" />
        <ellipse cx="210" cy="120" rx="84" ry="44" fill="#c7e69b" />
        <path d="M292 0 L344 0 L328 52 L282 40 Z" fill="#cbe59e" />
        <path d="M0 165 L68 175 L55 220 L0 220 Z" fill="#cbe59e" />
        {/* Azadi inner plaza paths */}
        <circle cx="210" cy="120" r="22" fill="#e9e4d5" stroke="#d4cdb9" strokeWidth="1.5" />
        <line x1="126" y1="120" x2="294" y2="120" stroke="#e4dfcf" strokeWidth="4" strokeDasharray="6 4" />
        {/* Major highways / yellow roads */}
        <ellipse cx="210" cy="120" rx="144" ry="80" fill="none" stroke="#f7e38b" strokeWidth="11" />
        <ellipse cx="210" cy="120" rx="144" ry="80" fill="none" stroke="#e6cd6d" strokeWidth="1.2" />
        {/* North-South Mohammad Ali Jenah & Saeidi */}
        <path d="M204 0 L204 42" stroke="#f7e38b" strokeWidth="13" />
        <path d="M216 0 L216 42" stroke="#f7e38b" strokeWidth="8" />
        <path d="M210 198 L210 220" stroke="#f7e38b" strokeWidth="14" />
        {/* East-West Azadi & Karaj Expressway */}
        <path d="M0 116 L68 116" stroke="#f7e38b" strokeWidth="12" />
        <path d="M352 116 L420 116" stroke="#f7e38b" strokeWidth="12" />
        {/* Ramps */}
        <path d="M325 38 Q365 72 376 116" fill="none" stroke="#f7e38b" strokeWidth="7" />
        <path d="M95 38 Q55 72 44 116" fill="none" stroke="#f7e38b" strokeWidth="7" />
        <path d="M340 168 Q378 168 420 176" fill="none" stroke="#f7e38b" strokeWidth="9" />
        {/* Street labels in Persian matching ref-details-1.png */}
        <text x="155" y="22" fontSize="10" fill="#6b685e" fontFamily="Vazirmatn, sans-serif">
          بزرگراه محمدعلی جناح
        </text>
        <text x="290" y="64" fontSize="10" fill="#6b685e" fontFamily="Vazirmatn, sans-serif">
          میدان آزادی
        </text>
        <text x="68" y="148" fontSize="10" fill="#6b685e" fontFamily="Vazirmatn, sans-serif">
          میدان آزادی
        </text>
        <text x="355" y="172" fontSize="10" fill="#6b685e" fontFamily="Vazirmatn, sans-serif">
          خیابان آزادی
        </text>
        <text x="364" y="212" fontSize="10" fill="#6b685e" fontFamily="Vazirmatn, sans-serif">
          میدان آزادی
        </text>
      </svg>

      {/* Center Magenta Map Pin matching ref-details-1.png */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[82%]"
      >
        <svg width="36" height="44" viewBox="0 0 36 44" fill="none" className="drop-shadow-[0_4px_6px_rgba(0,0,0,0.28)]">
          <path
            d="M18 2C9.716 2 3 8.716 3 17C3 28.25 18 42 18 42C18 42 33 28.25 33 17C33 8.716 26.284 2 18 2Z"
            fill="#a60a57"
          />
          <circle cx="18" cy="16.5" r="5.5" fill="#ffffff" />
        </svg>
      </div>
    </div>
  );
}

export function CeremonyModal({
  config,
  open,
  onClose,
  savedEntries,
  onSaveEntry,
}: CeremonyModalProps) {
  const { detailsModal } = config;
  const targetDate = useMemo(() => new Date(detailsModal.eventTargetIso), [detailsModal.eventTargetIso]);

  const [countdown, setCountdown] = useState<CountdownParts>(() => calculateCountdown(targetDate));
  const [calendarMenuOpen, setCalendarMenuOpen] = useState(false);
  const [routingOpen, setRoutingOpen] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [mapZoom, setMapZoom] = useState(1);

  // Form states
  const [guestName, setGuestName] = useState('');
  const [attendance, setAttendance] = useState<'yes' | 'no' | null>(null);
  const [memorialMessage, setMemorialMessage] = useState('');
  const [errors, setErrors] = useState<{ guestName?: string; attendance?: string }>({});
  const [shakeTrigger, setShakeTrigger] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const nameFieldRef = useRef<HTMLDivElement | null>(null);
  const attendanceFieldRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setCountdown(calculateCountdown(targetDate));
    const timer = window.setInterval(() => {
      setCountdown(calculateCountdown(targetDate));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, targetDate]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const calendarLinks = useMemo(
    () =>
      buildCalendarLinks({
        title: `${config.title} - ${config.persianBack.coupleNames}`,
        description: `${detailsModal.welcomeLine1}\n${detailsModal.welcomeLine2}`,
        location: detailsModal.address,
        startDate: targetDate,
        durationHours: detailsModal.eventDurationHours,
      }),
    [config.title, config.persianBack.coupleNames, detailsModal, targetDate]
  );

  const handleDownloadIcs = () => {
    const blob = new Blob([calendarLinks.icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'wedding-invitation.ics';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setCalendarMenuOpen(false);
  };

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(detailsModal.address);
    } catch {
      // Fallback gracefully if clipboard unavailable in sandbox
    }
    setCopiedAddress(true);
    window.setTimeout(() => setCopiedAddress(false), 2000);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const validation = validateRsvpForm({ guestName, attendance, memorialMessage });
    if (!validation.isValid) {
      setErrors(validation.errors);
      setShakeTrigger((prev) => prev + 1);
      if (validation.errors.guestName && nameFieldRef.current) {
        nameFieldRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (validation.errors.attendance && attendanceFieldRef.current) {
        attendanceFieldRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    const entry: SavedRsvpEntry = {
      id: `${Date.now()}`,
      guestName: guestName.trim(),
      attendance: attendance!,
      memorialMessage: memorialMessage.trim(),
      submittedAt: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
    };

    setIsSubmitting(true);
    try {
      await onSaveEntry(entry);
      setErrors({});
      setSubmittedSuccess(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setGuestName('');
    setAttendance(null);
    setMemorialMessage('');
    setErrors({});
    setSubmittedSuccess(false);
  };

  if (!open) return null;

  const [lat, lng] = detailsModal.coordinates;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ceremony-modal-title"
      data-testid="ceremony-modal"
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: config.theme.modalBg,
          color: config.theme.modalText,
        }}
        className="relative flex max-h-[90vh] w-full max-w-[440px] flex-col overflow-hidden rounded-[22px] shadow-[0_24px_64px_rgba(0,0,0,0.28)]"
      >
        {/* Sticky Modal Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-black/8 px-5 py-4">
          <h2 id="ceremony-modal-title" className="text-[16px] font-bold">
            {detailsModal.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن اطلاعات مراسم"
            data-testid="close-modal-btn"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full opacity-80 transition-colors hover:bg-black/5 hover:opacity-100 focus-visible:outline-2"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div
          data-testid="ceremony-modal-scroll"
          className="modal-scrollbar flex-1 overflow-y-auto px-5 pb-24 pt-6 text-center"
        >
          {/* Poetic Welcome Heading */}
          <div className="space-y-2">
            <p className="text-[20px] font-bold leading-[1.7] [text-wrap:balance]">
              {detailsModal.welcomeLine1}
              <br />
              {detailsModal.welcomeLine2}
            </p>
          </div>

          <HeartFlourishDivider color={config.theme.modalDivider} />

          {/* Live Countdown Timer */}
          <section aria-label={detailsModal.countdownTitle}>
            <h3 className="mb-4 text-[16px] font-bold opacity-90">
              {detailsModal.countdownTitle}
            </h3>

            <div
              dir="ltr"
              data-testid="countdown-timer"
              className="mx-auto grid max-w-[320px] grid-cols-4 gap-2 text-center"
            >
              {[
                { value: countdown.days, label: 'روز' },
                { value: countdown.hours, label: 'ساعت' },
                { value: countdown.minutes, label: 'دقیقه' },
                { value: countdown.seconds, label: 'ثانیه' },
              ].map((unit) => (
                <div key={unit.label} className="flex flex-col items-center">
                  <span className="text-[32px] font-extrabold leading-none tabular-nums">
                    {toPersianDigits(unit.value)}
                  </span>
                  <span className="mt-1.5 text-[13px] font-medium opacity-75">
                    {unit.label}
                  </span>
                </div>
              ))}
            </div>

            {/* Add to Calendar trigger + dropdown */}
            <div className="relative mt-5 inline-block">
              <button
                type="button"
                onClick={() => setCalendarMenuOpen((prev) => !prev)}
                aria-expanded={calendarMenuOpen}
                data-testid="add-to-calendar-btn"
                className="inline-flex cursor-pointer items-center gap-2 border-b border-[#55504c] pb-0.5 text-[14px] font-medium text-[#4a4541] transition-colors hover:text-[#8cb68d]"
              >
                <CalendarPlus className="h-4 w-4" />
                <span>افزودن به تقویم</span>
              </button>

              {calendarMenuOpen && (
                <div className="mt-3 flex flex-col gap-1.5 rounded-xl border border-[#e7e4de] bg-[#faf9f7] p-2 text-right shadow-md">
                  <a
                    href={calendarLinks.googleUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium text-[#3d3935] transition-colors hover:bg-white"
                  >
                    <span>یادآوری در تقویم گوگل</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#8a837b]" />
                  </a>
                  <button
                    type="button"
                    onClick={handleDownloadIcs}
                    className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-right text-[13px] font-medium text-[#3d3935] transition-colors hover:bg-white"
                  >
                    <span>یادآوری در تقویم اپل (ICS)</span>
                    <CalendarPlus className="h-3.5 w-3.5 text-[#8a837b]" />
                  </button>
                  <a
                    href={calendarLinks.outlookUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium text-[#3d3935] transition-colors hover:bg-white"
                  >
                    <span>یادآوری در تقویم اوت‌لوک</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#8a837b]" />
                  </a>
                  <a
                    href={calendarLinks.yahooUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium text-[#3d3935] transition-colors hover:bg-white"
                  >
                    <span>یادآوری در تقویم یاهو</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#8a837b]" />
                  </a>
                </div>
              )}
            </div>
          </section>

          {/* Location Map Section */}
          <section aria-label={detailsModal.locationTitle} className="mt-9">
            <h3 className="mb-4 text-[16px] font-bold text-[#4a4541]">
              {detailsModal.locationTitle}
            </h3>

            <div className="relative">
              <AzadiVenueMap zoom={mapZoom} />

              {/* Map Zoom Controls */}
              <div className="absolute left-2.5 top-2.5 flex flex-col overflow-hidden rounded-lg border border-[#dedad3] bg-white/95 shadow-sm">
                <button
                  type="button"
                  onClick={() => setMapZoom((z) => Math.min(1.6, Number((z + 0.2).toFixed(1))))}
                  aria-label="بزرگنمایی نقشه"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center text-[#4a4541] hover:bg-[#f3f1ee]"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMapZoom((z) => Math.max(1, Number((z - 0.2).toFixed(1))))}
                  aria-label="کوچک‌نمایی نقشه"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center border-t border-[#e8e5df] text-[#4a4541] hover:bg-[#f3f1ee]"
                >
                  <Minus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Address & Routing Action */}
            <div className="mt-3.5 flex flex-col items-center gap-2.5">
              <p className="flex items-center justify-center gap-1.5 text-[13.5px] leading-relaxed text-[#5c5752]">
                <MapPin className="h-4 w-4 shrink-0 text-[#a60a57]" />
                <span>{detailsModal.address}</span>
              </p>

              <button
                type="button"
                onClick={() => setRoutingOpen((prev) => !prev)}
                aria-expanded={routingOpen}
                data-testid="routing-btn"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#dcd7cf] bg-[#faf8f5] px-4 py-1.5 text-[13px] font-medium text-[#4a4541] transition-colors hover:bg-[#f1ede6]"
              >
                <Navigation className="h-3.5 w-3.5" style={{ color: config.theme.modalAccent }} />
                <span>مسیریابی</span>
              </button>

              {routingOpen && (
                <div className="mt-1 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[#e7e4de] bg-[#faf9f7] p-2.5 text-[12.5px]">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-white px-3 py-1.5 font-medium text-[#3d3935] shadow-xs hover:bg-[#f2efe9]"
                  >
                    گوگل‌مپ
                  </a>
                  <a
                    href={`https://neshan.org/maps/@${lat},${lng},16z`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-white px-3 py-1.5 font-medium text-[#3d3935] shadow-xs hover:bg-[#f2efe9]"
                  >
                    نشان
                  </a>
                  <a
                    href={`https://balad.ir/location?latitude=${lat}&longitude=${lng}&zoom=16`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-white px-3 py-1.5 font-medium text-[#3d3935] shadow-xs hover:bg-[#f2efe9]"
                  >
                    بلد
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyAddress}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white px-3 py-1.5 font-medium text-[#3d3935] shadow-xs hover:bg-[#f2efe9]"
                  >
                    {copiedAddress ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#6b9e6d]" />
                        <span>کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#7a746c]" />
                        <span>کپی آدرس</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </section>

          <HeartFlourishDivider color={config.theme.modalDivider} />

          {/* RSVP & Memorial Form OR Success Confirmation */}
          {submittedSuccess ? (
            <div data-testid="rsvp-success" className="py-6 text-center">
              <AnimatedSuccessCheck accentColor={config.theme.modalAccent} />
              <p className="mt-4 text-[17px] font-bold" style={{ color: config.theme.modalText }}>
                {detailsModal.successMessage}
              </p>
              <p className="mt-1.5 text-[13.5px] opacity-75">
                از همراهی و پیام پرمهر شما سپاسگزاریم
              </p>
              <button
                type="button"
                onClick={handleResetForm}
                style={{
                  borderColor: config.theme.modalAccent,
                  color: config.theme.modalAccent,
                }}
                className="mt-5 inline-flex cursor-pointer items-center justify-center rounded-full border px-5 py-2 text-[13.5px] font-semibold transition-colors hover:bg-black/5"
              >
                {detailsModal.submitNewLabel}
              </button>
            </div>
          ) : (
            <form id="rsvp-form" onSubmit={handleSubmit} noValidate className="space-y-6 text-right">
              {/* Guest Name Field */}
              <div
                ref={nameFieldRef}
                key={`name-${errors.guestName ? shakeTrigger : 0}`}
                className={errors.guestName ? 'animate-shake-x' : ''}
              >
                <label
                  htmlFor="rsvp-guest-name"
                  className="mb-3 block text-center text-[15px] font-bold text-[#3f3a36]"
                >
                  <span className="ml-1 text-[#5f5a55]">✽</span>
                  {detailsModal.nameQuestion}
                </label>
                <input
                  id="rsvp-guest-name"
                  type="text"
                  value={guestName}
                  onChange={(e) => {
                    setGuestName(e.target.value);
                    if (errors.guestName) {
                      setErrors((prev) => ({ ...prev, guestName: undefined }));
                    }
                  }}
                  placeholder="مثلاً: سارا رضایی"
                  className={`w-full rounded-md border bg-[#f2f2f2] px-4 py-3 text-right text-[14.5px] text-[#35312e] placeholder:text-[#9a948d] focus:bg-white focus:outline-none ${
                    errors.guestName
                      ? 'border-[#d65a5a] ring-1 ring-[#d65a5a]/30'
                      : 'border-transparent focus:border-[#8cb68d]'
                  }`}
                />
                {errors.guestName && (
                  <p role="alert" className="mt-1.5 text-center text-[12.5px] font-medium text-[#c84646]">
                    {errors.guestName}
                  </p>
                )}
              </div>

              {/* Attendance Radio Selection */}
              <div
                ref={attendanceFieldRef}
                key={`attend-${errors.attendance ? shakeTrigger : 0}`}
                className={errors.attendance ? 'animate-shake-x' : ''}
              >
                <div role="radiogroup" aria-labelledby="attendance-question-label">
                  <div
                    id="attendance-question-label"
                    className="mb-3 w-full text-center text-[15px] font-bold"
                    style={{ color: config.theme.modalText }}
                  >
                    <span className="ml-1 opacity-75">✽</span>
                    {detailsModal.attendanceQuestion}
                  </div>

                  <div className="space-y-2.5">
                    {(
                      [
                        { value: 'yes', label: detailsModal.attendYesLabel },
                        { value: 'no', label: detailsModal.attendNoLabel },
                      ] as const
                    ).map((option) => {
                      const selected = attendance === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          data-testid={`attendance-${option.value}`}
                          onClick={() => {
                            setAttendance(option.value);
                            if (errors.attendance) {
                              setErrors((prev) => ({ ...prev, attendance: undefined }));
                            }
                          }}
                          style={
                            selected
                              ? {
                                  borderColor: config.theme.modalAccent,
                                  backgroundColor: `${config.theme.modalAccent}1A`,
                                  color: config.theme.modalText,
                                }
                              : {
                                  borderColor: 'transparent',
                                  backgroundColor: '#f2f2f2',
                                  color: config.theme.modalText,
                                }
                          }
                          className="flex w-full cursor-pointer items-center justify-start gap-3 rounded-md border px-4 py-3.5 text-right text-[14.5px] font-medium transition-colors hover:brightness-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2"
                        >
                          <span
                            aria-hidden="true"
                            style={
                              selected
                                ? {
                                    borderColor: config.theme.modalAccent,
                                    backgroundColor: config.theme.modalAccent,
                                  }
                                : undefined
                            }
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                              selected ? '' : 'border-[#a6a09a] bg-transparent'
                            }`}
                          >
                            {selected && <span className="h-2 w-2 rounded-full bg-white" />}
                          </span>
                          <span>{option.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                {errors.attendance && (
                  <p role="alert" className="mt-1.5 text-center text-[12.5px] font-medium text-[#c84646]">
                    {errors.attendance}
                  </p>
                )}
              </div>

              <HeartFlourishDivider color={config.theme.modalDivider} />

              {/* Memorial Guestbook Box */}
              <div>
                <label
                  htmlFor="rsvp-memorial-msg"
                  className="mb-3 block text-center text-[15px] font-bold"
                  style={{ color: config.theme.modalText }}
                >
                  {detailsModal.memorialQuestion}
                </label>

                <div className="relative rounded-md bg-[#f2f2f2] p-3.5 transition-colors focus-within:bg-white focus-within:ring-1 focus-within:ring-black/20">
                  <textarea
                    id="rsvp-memorial-msg"
                    rows={4}
                    value={memorialMessage}
                    onChange={(e) => setMemorialMessage(e.target.value)}
                    placeholder={detailsModal.memorialPlaceholder}
                    className="w-full resize-none bg-transparent text-right text-[14px] leading-relaxed text-[#35312e] placeholder:text-[#918b84] focus:outline-none"
                  />
                </div>
              </div>

              <DotLineDivider color={config.theme.modalDivider} />
            </form>
          )}

          {/* Persisted Guestbook / RSVP Submissions */}
          {savedEntries.length > 0 && (
            <section aria-label="پاسخ‌های ثبت‌شده" className="mt-4 border-t border-[#f0ede9] pt-5 text-right">
              <div className="mb-3 flex items-center justify-between text-[13px] text-[#6d6761]">
                <span className="font-semibold text-[#45403c]">پاسخ‌های ثبت‌شده شما</span>
                <span className="tabular-nums">{toPersianDigits(savedEntries.length)} مورد</span>
              </div>
              <ul className="space-y-2.5" data-testid="saved-rsvp-list">
                {savedEntries.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-lg bg-[#f8f7f5] px-3.5 py-3 text-[13px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#35312e]">{item.guestName}</span>
                      <span className="text-[12px] text-[#6f6962]">
                        {item.attendance === 'yes' ? 'شرکت می‌کند' : 'شرکت نمی‌کند'} · {item.submittedAt}
                      </span>
                    </div>
                    {item.memorialMessage && (
                      <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#5c5650]">
                        {item.memorialMessage}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Floating Bottom Submit Button */}
        {!submittedSuccess && (
          <div
            style={{
              background: `linear-gradient(to top, ${config.theme.modalBg} 30%, ${config.theme.modalBg}eb 70%, transparent 100%)`,
            }}
            className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center pb-5 pt-6"
          >
            <button
              type="submit"
              form="rsvp-form"
              disabled={isSubmitting}
              data-testid="submit-rsvp-btn"
              style={{ backgroundColor: config.theme.modalAccent }}
              className="pointer-events-auto cursor-pointer rounded-full px-9 py-3 text-[15px] font-bold text-white shadow-[0_8px_22px_rgba(0,0,0,0.22)] transition-all duration-150 hover:brightness-95 active:scale-95 disabled:cursor-wait disabled:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {isSubmitting ? 'در حال ثبت...' : detailsModal.submitLabel}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
