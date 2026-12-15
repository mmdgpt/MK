import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCalendarLinks,
  calculateCountdown,
  computeStageDimensions,
  toPersianDigits,
  validateRsvpForm,
} from './countdown';

test('toPersianDigits converts ASCII numerals while preserving non-digits', () => {
  assert.equal(toPersianDigits(1405), '۱۴۰۵');
  assert.equal(toPersianDigits('21 خرداد 1405 - 19:00'), '۲۱ خرداد ۱۴۰۵ - ۱۹:۰۰');
  assert.equal(toPersianDigits(0), '۰');
});

test('calculateCountdown returns exact days, hours, minutes, seconds for future event', () => {
  const now = new Date('2026-12-10T05:05:18Z');
  const target = new Date('2026-12-24T18:00:00Z');
  const result = calculateCountdown(target, now);
  assert.equal(result.isPast, false);
  assert.equal(result.days, 14);
  assert.equal(result.hours, 12);
  assert.equal(result.minutes, 54);
  assert.equal(result.seconds, 42);
});

test('calculateCountdown clamps to zero when target date is in the past', () => {
  const now = new Date('2026-12-25T00:00:00Z');
  const target = new Date('2026-12-24T18:00:00Z');
  const result = calculateCountdown(target, now);
  assert.deepEqual(result, {
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isPast: true,
  });
});

test('validateRsvpForm rejects empty guest name and missing attendance', () => {
  const emptyRes = validateRsvpForm({
    guestName: '   ',
    attendance: null,
    memorialMessage: '',
  });
  assert.equal(emptyRes.isValid, false);
  assert.ok(emptyRes.errors.guestName);
  assert.ok(emptyRes.errors.attendance);

  const validRes = validateRsvpForm({
    guestName: 'سارا رضایی',
    attendance: 'yes',
    memorialMessage: 'پیوندتان مبارک',
  });
  assert.equal(validRes.isValid, true);
  assert.deepEqual(validRes.errors, {});
});

test('buildCalendarLinks produces valid Google, Outlook, Yahoo URLs and RFC-5545 ICS', () => {
  const links = buildCalendarLinks({
    title: 'جشن عروسی فاطمه و محمد',
    description: 'به سنت عشق گرد هم می‌آییم',
    location: 'تهران، میدان آزادی، تالار آزادی',
    startDate: new Date('2026-12-24T14:30:00Z'),
    durationHours: 4,
  });

  assert.ok(links.googleUrl.startsWith('https://calendar.google.com/calendar/render?'));
  assert.ok(links.googleUrl.includes('20261224T143000Z%2F20261224T183000Z'));
  assert.ok(links.outlookUrl.startsWith('https://outlook.live.com/calendar/0/deeplink/compose?'));
  assert.ok(links.yahooUrl.startsWith('https://calendar.yahoo.com/?'));
  assert.ok(links.icsContent.includes('BEGIN:VCALENDAR'));
  assert.ok(links.icsContent.includes('DTSTART:20261224T143000Z'));
  assert.ok(links.icsContent.includes('DTEND:20261224T183000Z'));
  assert.ok(links.icsContent.includes('END:VCALENDAR'));
});

test('computeStageDimensions keeps 570:810 card proportion and zoomed-in size within both desktop and mobile viewports', () => {
  const desktop = computeStageDimensions(1440, 900);
  assert.ok(desktop.cardWidth >= 520 && desktop.cardWidth <= 650);
  assert.ok(desktop.cardHeight >= 740 && desktop.cardHeight <= 900 * 0.9);
  assert.ok(Math.abs(desktop.cardWidth / desktop.cardHeight - 570 / 810) < 0.02);

  const mobile = computeStageDimensions(390, 844);
  assert.ok(mobile.cardWidth >= 330 && mobile.cardWidth <= 390 * 0.94);
  assert.ok(mobile.cardHeight <= 844 * 0.8);
  assert.ok(mobile.envelopeWidth <= 390 * 0.9);
  assert.ok(Math.abs(mobile.cardWidth / mobile.cardHeight - 570 / 810) < 0.02);
});
