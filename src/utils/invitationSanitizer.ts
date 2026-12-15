import {
  CardTextLayout,
  DEFAULT_TEXT_LAYOUT,
  NavigationLinkSlot,
  TEXT_BLOCK_IDS,
  TextLayoutStyle,
  WEDDING_CONFIG,
  WeddingEventConfig,
} from '../data/weddingConfig';

export interface FirestoreInvitationPayload {
  title: string;
  autoFlipSeconds: number;
  persianFront: WeddingEventConfig['persianBack'];
  englishBack: WeddingEventConfig['englishFront'];
  detailsModal: WeddingEventConfig['detailsModal'];
  stamp: WeddingEventConfig['stamp'];
  theme: WeddingEventConfig['theme'];
  assets: WeddingEventConfig['assets'];
  textLayout: CardTextLayout;
  updatedBy: string;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const MAX_ASSET_URL_LENGTH = 115_000;

function clampString(val: unknown, fallback: string, minLen: number, maxLen: number): string {
  const str = typeof val === 'string' ? val.trim() : '';
  const sliced = str.slice(0, maxLen);
  if (sliced.length < minLen) {
    return fallback.slice(0, maxLen);
  }
  return sliced;
}

function clampNumber(val: unknown, fallback: number, min: number, max: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function sanitizeHexColor(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (HEX_COLOR_RE.test(trimmed)) return trimmed.toLowerCase();
  return fallback;
}

export function sanitizeAssetUrl(val: unknown, fallback: string, allowEmpty = false): string {
  if (val === undefined || val === null) return fallback;
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (!trimmed) return allowEmpty ? '' : fallback;
  if (trimmed.length > MAX_ASSET_URL_LENGTH) return fallback;
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return fallback;
}

const MAX_NAV_URL_LENGTH = 600;
const BARE_DOMAIN_RE = /^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:[/?#].*)?$/;

/**
 * Sanitizes an external navigation URL (Google Maps, Neshan, Waze, etc.).
 * Allows https:// and http:// URLs, auto-prepends https:// for bare domains (e.g. nshn.ir/abc),
 * and strictly rejects unsafe schemes (javascript:, data:, vbscript:, file:).
 */
export function sanitizeNavigationUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > MAX_NAV_URL_LENGTH) return '';

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    return trimmed;
  }

  // Reject any explicit non-http(s) scheme (javascript:, data:, mailto:, ftp:, etc.)
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return '';
  }

  if (BARE_DOMAIN_RE.test(trimmed)) {
    const prefixed = `https://${trimmed}`;
    return prefixed.length <= MAX_NAV_URL_LENGTH ? prefixed : '';
  }

  return '';
}

export function sanitizeNavigationLinks(
  raw: unknown
): [NavigationLinkSlot, NavigationLinkSlot] {
  const defaults = WEDDING_CONFIG.detailsModal.navigationLinks;
  const list = Array.isArray(raw) ? raw : [];
  const slots = [0, 1].map((idx) => {
    const def = defaults[idx];
    const item = list[idx];
    if (!item || typeof item !== 'object') {
      return { label: def.label, url: def.url };
    }
    const obj = item as Partial<NavigationLinkSlot>;
    const label = typeof obj.label === 'string' ? obj.label.trim().slice(0, 60) : def.label;
    const url = sanitizeNavigationUrl(obj.url);
    return { label, url };
  });
  return slots as [NavigationLinkSlot, NavigationLinkSlot];
}

export interface ResolvedNavigationButton {
  index: number;
  label: string;
  href: string;
  isCustom: boolean;
}

/**
 * Resolves the 2 configurable navigation slots (Google Maps & Neshan) into clickable guest buttons.
 * Uses the admin's pasted URL whenever set; falls back to coordinate-based Google Maps / Neshan
 * URLs if a slot has a label but its URL was left empty.
 */
export function resolveNavigationButtons(
  navigationLinks: readonly NavigationLinkSlot[] | undefined,
  coordinates: [number, number]
): ResolvedNavigationButton[] {
  const [lat, lng] = coordinates;
  const safeLat = Number.isFinite(lat) ? lat : WEDDING_CONFIG.detailsModal.coordinates[0];
  const safeLng = Number.isFinite(lng) ? lng : WEDDING_CONFIG.detailsModal.coordinates[1];
  const fallbackUrls = [
    `https://www.google.com/maps/dir/?api=1&destination=${safeLat},${safeLng}`,
    `https://neshan.org/maps/@${safeLat},${safeLng},16z`,
  ];
  const fallbackLabels = ['گوگل‌مپ', 'نشان'];

  const sanitized = sanitizeNavigationLinks(navigationLinks);
  const resolved: ResolvedNavigationButton[] = [];

  for (let i = 0; i < 2; i += 1) {
    const slot = sanitized[i];
    const hasCustomUrl = Boolean(slot.url);
    const label = slot.label || (hasCustomUrl ? fallbackLabels[i] : '');
    if (!label && !hasCustomUrl) continue;
    resolved.push({
      index: i,
      label: label || fallbackLabels[i],
      href: hasCustomUrl ? slot.url : fallbackUrls[i],
      isCustom: hasCustomUrl,
    });
  }

  return resolved;
}

export function sanitizeTextLayout(raw: unknown): CardTextLayout {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const result = {} as CardTextLayout;
  for (const id of TEXT_BLOCK_IDS) {
    const def = DEFAULT_TEXT_LAYOUT[id];
    const item = src[id];
    if (item && typeof item === 'object') {
      const obj = item as Partial<TextLayoutStyle>;
      const rawFontId = typeof obj.fontId === 'string' ? obj.fontId.trim().slice(0, 64) : '';
      result[id] = {
        x: Math.round(clampNumber(obj.x, def.x, -150, 150)),
        y: Math.round(clampNumber(obj.y, def.y, -220, 220)),
        fontScale: Math.round(clampNumber(obj.fontScale, def.fontScale, 0.5, 2) * 100) / 100,
        fontId: /^[a-zA-Z0-9_-]*$/.test(rawFontId) ? rawFontId : '',
      };
    } else {
      result[id] = { ...def };
    }
  }
  return result;
}

/**
 * Extracts [latitude, longitude] from a Google Maps URL or "lat, lng" coordinate text.
 */
export function parseGoogleMapsCoordinates(input: string): [number, number] | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const patterns = [
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll|destination)=(-?\d+(?:\.\d+)?)(?:%2C|,)\s*(-?\d+(?:\.\d+)?)/i,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /^\s*(-?\d+(?:\.\d+)?)\s*[,،\s]\s*(-?\d+(?:\.\d+)?)\s*$/,
  ];

  for (const re of patterns) {
    const match = trimmed.match(re);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        return [lat, lng];
      }
    }
  }

  return null;
}

/**
 * Normalizes and strictly bounds a WeddingEventConfig into the exact schema
 * enforced by `/firestore.rules` and `/firebase-blueprint.json`.
 */
export function sanitizeInvitationForFirestore(
  config: WeddingEventConfig,
  uid: string
): FirestoreInvitationPayload {
  const def = WEDDING_CONFIG;
  const pf = config.persianBack;
  const eb = config.englishFront;
  const dm = config.detailsModal;
  const st = config.stamp;
  const th = config.theme ?? def.theme;
  const as = config.assets ?? def.assets;

  const dateLines: [string, string, string] = [
    clampString(eb.dateLines?.[0], def.englishFront.dateLines[0], 0, 10),
    clampString(eb.dateLines?.[1], def.englishFront.dateLines[1], 0, 10),
    clampString(eb.dateLines?.[2], def.englishFront.dateLines[2], 0, 10),
  ];

  const lat = clampNumber(dm.coordinates?.[0], def.detailsModal.coordinates[0], -90, 90);
  const lng = clampNumber(dm.coordinates?.[1], def.detailsModal.coordinates[1], -180, 180);

  return {
    title: clampString(config.title, def.title, 1, 140),
    autoFlipSeconds: Math.round(clampNumber(config.autoFlipSeconds, def.autoFlipSeconds, 0, 60)),
    persianFront: {
      bismillah: clampString(pf.bismillah, def.persianBack.bismillah, 0, 120),
      coupleNames: clampString(pf.coupleNames, def.persianBack.coupleNames, 1, 120),
      familyNames: clampString(pf.familyNames, def.persianBack.familyNames, 0, 140),
      poemLine1: clampString(pf.poemLine1, def.persianBack.poemLine1, 0, 180),
      poemLine2: clampString(pf.poemLine2, def.persianBack.poemLine2, 0, 180),
      invitationNote: clampString(pf.invitationNote, def.persianBack.invitationNote, 0, 220),
      dayOfWeek: clampString(pf.dayOfWeek, def.persianBack.dayOfWeek, 0, 60),
      jalaliDay: clampString(pf.jalaliDay, def.persianBack.jalaliDay, 0, 20),
      jalaliMonthYear: clampString(pf.jalaliMonthYear, def.persianBack.jalaliMonthYear, 0, 60),
      timeLabel: clampString(pf.timeLabel, def.persianBack.timeLabel, 0, 60),
      venueName: clampString(pf.venueName, def.persianBack.venueName, 0, 140),
    },
    englishBack: {
      dateLines,
      kicker: clampString(eb.kicker, def.englishFront.kicker, 0, 120),
      brideName: clampString(eb.brideName, def.englishFront.brideName, 0, 80),
      groomName: clampString(eb.groomName, def.englishFront.groomName, 0, 80),
      fullDate: clampString(eb.fullDate, def.englishFront.fullDate, 0, 120),
      addressLine1: clampString(eb.addressLine1, def.englishFront.addressLine1, 0, 160),
      addressLine2: clampString(eb.addressLine2, def.englishFront.addressLine2, 0, 160),
    },
    detailsModal: {
      title: clampString(dm.title, def.detailsModal.title, 1, 80),
      welcomeLine1: clampString(dm.welcomeLine1, def.detailsModal.welcomeLine1, 0, 200),
      welcomeLine2: clampString(dm.welcomeLine2, def.detailsModal.welcomeLine2, 0, 200),
      countdownTitle: clampString(dm.countdownTitle, def.detailsModal.countdownTitle, 0, 80),
      eventTargetIso: clampString(dm.eventTargetIso, def.detailsModal.eventTargetIso, 10, 40),
      eventDurationHours: Math.round(
        clampNumber(dm.eventDurationHours, def.detailsModal.eventDurationHours, 1, 48)
      ),
      locationTitle: clampString(dm.locationTitle, def.detailsModal.locationTitle, 0, 80),
      address: clampString(dm.address, def.detailsModal.address, 0, 300),
      gardenAddress: clampString(
        dm.gardenAddress ?? def.detailsModal.gardenAddress,
        def.detailsModal.gardenAddress,
        0,
        300
      ),
      coordinates: [lat, lng],
      navigationLinks: sanitizeNavigationLinks(dm.navigationLinks),
      nameQuestion: clampString(dm.nameQuestion, def.detailsModal.nameQuestion, 1, 140),
      attendanceQuestion: clampString(
        dm.attendanceQuestion,
        def.detailsModal.attendanceQuestion,
        1,
        140
      ),
      attendYesLabel: clampString(dm.attendYesLabel, def.detailsModal.attendYesLabel, 1, 80),
      attendNoLabel: clampString(dm.attendNoLabel, def.detailsModal.attendNoLabel, 1, 80),
      memorialQuestion: clampString(dm.memorialQuestion, def.detailsModal.memorialQuestion, 0, 140),
      memorialPlaceholder: clampString(
        dm.memorialPlaceholder,
        def.detailsModal.memorialPlaceholder,
        0,
        140
      ),
      submitLabel: clampString(dm.submitLabel, def.detailsModal.submitLabel, 1, 60),
      submitNewLabel: clampString(dm.submitNewLabel, def.detailsModal.submitNewLabel, 1, 60),
      successMessage: clampString(dm.successMessage, def.detailsModal.successMessage, 1, 140),
    },
    stamp: {
      line1: clampString(st.line1, def.stamp.line1, 0, 40),
      line2: clampString(st.line2, def.stamp.line2, 0, 40),
      footer: clampString(st.footer, def.stamp.footer, 0, 40),
    },
    theme: {
      stageBg: sanitizeHexColor(th.stageBg, def.theme.stageBg),
      persianCardBg: sanitizeHexColor(th.persianCardBg, def.theme.persianCardBg),
      persianCardText: sanitizeHexColor(th.persianCardText, def.theme.persianCardText),
      persianCardAccent: sanitizeHexColor(th.persianCardAccent, def.theme.persianCardAccent),
      englishCardBg: sanitizeHexColor(th.englishCardBg, def.theme.englishCardBg),
      englishCardText: sanitizeHexColor(th.englishCardText, def.theme.englishCardText),
      englishCardAccent: sanitizeHexColor(th.englishCardAccent, def.theme.englishCardAccent),
      englishRibbonBg: sanitizeHexColor(th.englishRibbonBg, def.theme.englishRibbonBg),
      modalBg: sanitizeHexColor(th.modalBg, def.theme.modalBg),
      modalText: sanitizeHexColor(th.modalText, def.theme.modalText),
      modalAccent: sanitizeHexColor(th.modalAccent, def.theme.modalAccent),
      modalDivider: sanitizeHexColor(th.modalDivider, def.theme.modalDivider),
      stampAccent: sanitizeHexColor(th.stampAccent, def.theme.stampAccent),
      controlsBg: sanitizeHexColor(th.controlsBg, def.theme.controlsBg),
      controlsText: sanitizeHexColor(th.controlsText, def.theme.controlsText),
    },
    assets: {
      bridalLaceBg: sanitizeAssetUrl(as.bridalLaceBg, def.assets.bridalLaceBg),
      parchmentMarble: sanitizeAssetUrl(as.parchmentMarble, def.assets.parchmentMarble),
      champagneLining: sanitizeAssetUrl(as.champagneLining, def.assets.champagneLining),
      callaLily: sanitizeAssetUrl(as.callaLily, def.assets.callaLily, true),
      whiteOrchid: sanitizeAssetUrl(as.whiteOrchid, def.assets.whiteOrchid, true),
      goldenWaxSeal: sanitizeAssetUrl(as.goldenWaxSeal, def.assets.goldenWaxSeal),
      persianCardBgImage: sanitizeAssetUrl(
        as.persianCardBgImage,
        def.assets.persianCardBgImage,
        true
      ),
      englishCardBgImage: sanitizeAssetUrl(
        as.englishCardBgImage,
        def.assets.englishCardBgImage,
        true
      ),
    },
    textLayout: sanitizeTextLayout(config.textLayout),
    updatedBy: uid.slice(0, 128),
  };
}

/**
 * Safely merges a remote Firestore invitation document onto default `WEDDING_CONFIG`,
 * validating colors and image URLs while filling any missing fields cleanly.
 */
export function mergeInvitationWithDefaults(
  remote: Record<string, unknown> | null | undefined
): WeddingEventConfig {
  const def = WEDDING_CONFIG;
  if (!remote || typeof remote !== 'object') {
    return structuredClone(def);
  }

  const pf = (remote.persianFront ?? {}) as Partial<WeddingEventConfig['persianBack']>;
  const eb = (remote.englishBack ?? {}) as Partial<WeddingEventConfig['englishFront']>;
  const dm = (remote.detailsModal ?? {}) as Partial<WeddingEventConfig['detailsModal']>;
  const st = (remote.stamp ?? {}) as Partial<WeddingEventConfig['stamp']>;
  const th = (remote.theme ?? {}) as Partial<WeddingEventConfig['theme']>;
  const as = (remote.assets ?? {}) as Partial<WeddingEventConfig['assets']>;

  const remoteDateLines = Array.isArray(eb.dateLines) && eb.dateLines.length === 3
    ? ([
        String(eb.dateLines[0] ?? ''),
        String(eb.dateLines[1] ?? ''),
        String(eb.dateLines[2] ?? ''),
      ] as [string, string, string])
    : def.englishFront.dateLines;

  const remoteCoords =
    Array.isArray(dm.coordinates) &&
    dm.coordinates.length === 2 &&
    Number.isFinite(Number(dm.coordinates[0])) &&
    Number.isFinite(Number(dm.coordinates[1]))
      ? ([Number(dm.coordinates[0]), Number(dm.coordinates[1])] as [number, number])
      : def.detailsModal.coordinates;

  return {
    title: typeof remote.title === 'string' && remote.title.trim() ? remote.title : def.title,
    autoFlipSeconds:
      typeof remote.autoFlipSeconds === 'number' && Number.isFinite(remote.autoFlipSeconds)
        ? remote.autoFlipSeconds
        : def.autoFlipSeconds,
    persianBack: {
      ...def.persianBack,
      ...pf,
    },
    englishFront: {
      ...def.englishFront,
      ...eb,
      dateLines: remoteDateLines,
    },
    detailsModal: {
      ...def.detailsModal,
      ...dm,
      locationTitle:
        typeof dm.locationTitle === 'string' &&
        dm.locationTitle.trim() &&
        dm.locationTitle.trim() !== 'موقعیت مکانی'
          ? dm.locationTitle.trim()
          : def.detailsModal.locationTitle,
      gardenAddress:
        typeof dm.gardenAddress === 'string'
          ? dm.gardenAddress
          : def.detailsModal.gardenAddress,
      coordinates: remoteCoords,
      navigationLinks: sanitizeNavigationLinks(dm.navigationLinks),
      eventDurationHours:
        typeof dm.eventDurationHours === 'number' && Number.isFinite(dm.eventDurationHours)
          ? dm.eventDurationHours
          : def.detailsModal.eventDurationHours,
    },
    stamp: {
      ...def.stamp,
      ...st,
    },
    theme: {
      stageBg: sanitizeHexColor(th.stageBg, def.theme.stageBg),
      persianCardBg: sanitizeHexColor(th.persianCardBg, def.theme.persianCardBg),
      persianCardText: sanitizeHexColor(th.persianCardText, def.theme.persianCardText),
      persianCardAccent: sanitizeHexColor(th.persianCardAccent, def.theme.persianCardAccent),
      englishCardBg: sanitizeHexColor(th.englishCardBg, def.theme.englishCardBg),
      englishCardText: sanitizeHexColor(th.englishCardText, def.theme.englishCardText),
      englishCardAccent: sanitizeHexColor(th.englishCardAccent, def.theme.englishCardAccent),
      englishRibbonBg: sanitizeHexColor(th.englishRibbonBg, def.theme.englishRibbonBg),
      modalBg: sanitizeHexColor(th.modalBg, def.theme.modalBg),
      modalText: sanitizeHexColor(th.modalText, def.theme.modalText),
      modalAccent: sanitizeHexColor(th.modalAccent, def.theme.modalAccent),
      modalDivider: sanitizeHexColor(th.modalDivider, def.theme.modalDivider),
      stampAccent: sanitizeHexColor(th.stampAccent, def.theme.stampAccent),
      controlsBg: sanitizeHexColor(th.controlsBg, def.theme.controlsBg),
      controlsText: sanitizeHexColor(th.controlsText, def.theme.controlsText),
    },
    assets: {
      bridalLaceBg: sanitizeAssetUrl(as.bridalLaceBg, def.assets.bridalLaceBg),
      parchmentMarble: sanitizeAssetUrl(as.parchmentMarble, def.assets.parchmentMarble),
      champagneLining: sanitizeAssetUrl(as.champagneLining, def.assets.champagneLining),
      callaLily: sanitizeAssetUrl(as.callaLily, def.assets.callaLily, true),
      whiteOrchid: sanitizeAssetUrl(as.whiteOrchid, def.assets.whiteOrchid, true),
      goldenWaxSeal: sanitizeAssetUrl(as.goldenWaxSeal, def.assets.goldenWaxSeal),
      persianCardBgImage: sanitizeAssetUrl(
        as.persianCardBgImage,
        def.assets.persianCardBgImage,
        true
      ),
      englishCardBgImage: sanitizeAssetUrl(
        as.englishCardBgImage,
        def.assets.englishCardBgImage,
        true
      ),
    },
    textLayout: remote.textLayout
      ? sanitizeTextLayout(remote.textLayout)
      : structuredClone(def.textLayout),
  };
}
