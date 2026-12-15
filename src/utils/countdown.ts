export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
}

export interface RsvpInput {
  guestName: string;
  attendance: 'yes' | 'no' | null;
  memorialMessage: string;
}

export interface RsvpValidationResult {
  isValid: boolean;
  errors: {
    guestName?: string;
    attendance?: string;
  };
}

export interface CalendarEventSpec {
  title: string;
  description: string;
  location: string;
  startDate: Date;
  durationHours: number;
}

export interface StageDimensions {
  cardWidth: number;
  cardHeight: number;
  envelopeWidth: number;
  envelopeHeight: number;
}

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

export function padTwo(num: number): string {
  return String(Math.max(0, Math.floor(num))).padStart(2, '0');
}

export function calculateCountdown(targetDate: Date, now: Date = new Date()): CountdownParts {
  const diffMs = targetDate.getTime() - now.getTime();
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { days, hours, minutes, seconds, isPast: false };
}

export function validateRsvpForm(input: RsvpInput): RsvpValidationResult {
  const errors: RsvpValidationResult['errors'] = {};
  if (!input.guestName.trim()) {
    errors.guestName = 'لطفاً به این پرسش پاسخ دهید !';
  }
  if (input.attendance !== 'yes' && input.attendance !== 'no') {
    errors.attendance = 'لطفاً به این پرسش پاسخ دهید !';
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

function formatUtcCompact(date: Date): string {
  const y = date.getUTCFullYear();
  const m = padTwo(date.getUTCMonth() + 1);
  const d = padTwo(date.getUTCDate());
  const h = padTwo(date.getUTCHours());
  const min = padTwo(date.getUTCMinutes());
  const s = padTwo(date.getUTCSeconds());
  return `${y}${m}${d}T${h}${min}${s}Z`;
}

export function buildCalendarLinks(event: CalendarEventSpec): {
  googleUrl: string;
  outlookUrl: string;
  yahooUrl: string;
  icsContent: string;
} {
  const endDate = new Date(event.startDate.getTime() + event.durationHours * 3600 * 1000);
  const startUtc = formatUtcCompact(event.startDate);
  const endUtc = formatUtcCompact(endDate);

  const googleParams = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${startUtc}/${endUtc}`,
    details: event.description,
    location: event.location,
  });

  const outlookParams = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: event.title,
    startdt: event.startDate.toISOString(),
    enddt: endDate.toISOString(),
    body: event.description,
    location: event.location,
  });

  const yahooParams = new URLSearchParams({
    v: '60',
    title: event.title,
    st: startUtc,
    et: endUtc,
    desc: event.description,
    in_loc: event.location,
  });

  const escapeIcs = (value: string) =>
    value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Digital Wedding Invitation//FA',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `DTSTART:${startUtc}`,
    `DTEND:${endUtc}`,
    `SUMMARY:${escapeIcs(event.title)}`,
    `DESCRIPTION:${escapeIcs(event.description)}`,
    `LOCATION:${escapeIcs(event.location)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  return {
    googleUrl: `https://calendar.google.com/calendar/render?${googleParams.toString()}`,
    outlookUrl: `https://outlook.live.com/calendar/0/deeplink/compose?${outlookParams.toString()}`,
    yahooUrl: `https://calendar.yahoo.com/?${yahooParams.toString()}`,
    icsContent,
  };
}

/**
 * Computes responsive card (570:810 aspect ratio) and envelope (1.54:1 aspect ratio)
 * pixel sizes so both desktop (1440x900) and mobile (390x844) look balanced with room
 * for the tilted envelope behind the card and the bottom floating controls bar.
 */
export function computeStageDimensions(viewportWidth: number, viewportHeight: number): StageDimensions {
  const safeW = Math.max(320, viewportWidth);
  const safeH = Math.max(520, viewportHeight);

  // Reserve space for top margin and bottom controls while keeping the open card large & zoomed-in
  const maxCardHeight = safeH * (safeW >= 900 ? 0.88 : 0.78);
  const maxCardWidth = safeW * (safeW >= 900 ? 0.5 : 0.91);

  const cardAspect = 570 / 810; // ~0.7037
  let cardHeight = Math.min(maxCardHeight, 840);
  let cardWidth = cardHeight * cardAspect;

  if (cardWidth > maxCardWidth) {
    cardWidth = maxCardWidth;
    cardHeight = cardWidth / cardAspect;
  }

  // Envelope comfortably fits the card inside and spans nicely when closed
  const maxEnvWidth = safeW * (safeW >= 900 ? 0.56 : 0.88);
  const targetEnvWidth = Math.max(cardWidth * 1.24, Math.min(maxEnvWidth, 560));
  const envelopeWidth = Math.min(targetEnvWidth, maxEnvWidth);
  const envelopeHeight = envelopeWidth / 1.54;

  return {
    cardWidth: Math.round(cardWidth),
    cardHeight: Math.round(cardHeight),
    envelopeWidth: Math.round(envelopeWidth),
    envelopeHeight: Math.round(envelopeHeight),
  };
}
