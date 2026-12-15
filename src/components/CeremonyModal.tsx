import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Navigation, X } from 'lucide-react';
import { WeddingEventConfig } from '../data/weddingConfig';
import {
  calculateCountdown,
  CountdownParts,
  toPersianDigits,
  validateRsvpForm,
} from '../utils/countdown';
import { resolveNavigationButtons } from '../utils/invitationSanitizer';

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

/** Live embedded Google Map centered on the ceremony coordinates */
function GoogleVenueMap({ lat, lng, address }: { lat: number; lng: number; address: string }) {
  const safeLat = Number.isFinite(lat) ? lat : 35.69979;
  const safeLng = Number.isFinite(lng) ? lng : 51.33798;
  const embedSrc = `https://maps.google.com/maps?q=${encodeURIComponent(
    `${safeLat},${safeLng}`
  )}&hl=fa&z=16&output=embed`;

  return (
    <div className="relative h-[220px] w-full overflow-hidden rounded-xl border border-[#e5e2dc] bg-[#efeee9]">
      <iframe
        title={`نقشه گوگل: ${address}`}
        src={embedSrc}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        data-testid="google-venue-map"
        className="h-full w-full border-0"
        allowFullScreen
      />
    </div>
  );
}

export function CeremonyModal({
  config,
  open,
  onClose,
  onSaveEntry,
}: CeremonyModalProps) {
  const { detailsModal } = config;
  const targetDate = useMemo(() => new Date(detailsModal.eventTargetIso), [detailsModal.eventTargetIso]);

  const [countdown, setCountdown] = useState<CountdownParts>(() => calculateCountdown(targetDate));
  const [routingOpen, setRoutingOpen] = useState(true);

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
  const navButtons = resolveNavigationButtons(detailsModal.navigationLinks, [lat, lng]);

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
          </section>

          {/* Location Map Section */}
          <section aria-label={detailsModal.locationTitle} className="mt-9">
            <h3 className="mb-4 text-[16px] font-bold opacity-90">
              {detailsModal.locationTitle}
            </h3>

            <GoogleVenueMap lat={lat} lng={lng} address={detailsModal.address} />

            {/* Restaurant & Garden Addresses + Routing Action */}
            <div className="mt-3.5 flex flex-col items-center gap-2.5">
              {(detailsModal.address.trim() || detailsModal.gardenAddress.trim()) && (
                <div
                  data-testid="venue-addresses"
                  className="w-full space-y-2 rounded-xl border border-[#ece7df] bg-[#faf9f6] px-3.5 py-2.5 text-right text-[13px] leading-relaxed text-[#4f4a45]"
                >
                  {detailsModal.address.trim() && (
                    <p
                      data-testid="restaurant-address"
                      className="flex items-start gap-1.5"
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#a60a57]" />
                      <span>
                        <strong className="font-bold text-[#2f2a26]">آدرس رستوران: </strong>
                        {detailsModal.address}
                      </span>
                    </p>
                  )}
                  {detailsModal.gardenAddress.trim() && (
                    <p
                      data-testid="garden-address"
                      className={`flex items-start gap-1.5 ${
                        detailsModal.address.trim() ? 'border-t border-[#ece7df] pt-2' : ''
                      }`}
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#6e9c70]" />
                      <span>
                        <strong className="font-bold text-[#2f2a26]">آدرس باغ: </strong>
                        {detailsModal.gardenAddress}
                      </span>
                    </p>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setRoutingOpen((prev) => !prev)}
                aria-expanded={routingOpen}
                data-testid="routing-btn"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#dcd7cf] bg-[#faf8f5] px-4 py-1.5 text-[13px] font-medium text-[#4a4541] transition-colors hover:bg-[#f1ede6]"
              >
                <Navigation className="h-3.5 w-3.5" style={{ color: config.theme.modalAccent }} />
                <span>مسیریابی باغ</span>
              </button>

              {routingOpen && (
                <div
                  data-testid="routing-links-panel"
                  className="mt-1 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[#e7e4de] bg-[#faf9f7] p-2.5 text-[12.5px]"
                >
                  {navButtons.map((btn) => (
                    <a
                      key={btn.index}
                      href={btn.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`nav-link-${btn.index}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 font-medium text-[#3d3935] shadow-xs transition-colors hover:bg-[#f2efe9]"
                    >
                      <Navigation
                        className="h-3 w-3 shrink-0"
                        style={{ color: config.theme.modalAccent }}
                      />
                      <span>{btn.label}</span>
                    </a>
                  ))}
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
                data-testid="submit-new-rsvp-btn"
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
