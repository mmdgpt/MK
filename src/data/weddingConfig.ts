export interface NavigationLinkSlot {
  label: string;
  url: string;
}

export interface WeddingEventConfig {
  title: string;
  englishFront: {
    dateLines: [string, string, string];
    kicker: string;
    brideName: string;
    groomName: string;
    fullDate: string;
    addressLine1: string;
    addressLine2: string;
  };
  persianBack: {
    bismillah: string;
    coupleNames: string;
    familyNames: string;
    poemLine1: string;
    poemLine2: string;
    invitationNote: string;
    dayOfWeek: string;
    jalaliDay: string;
    jalaliMonthYear: string;
    timeLabel: string;
    venueName: string;
  };
  detailsModal: {
    title: string;
    welcomeLine1: string;
    welcomeLine2: string;
    countdownTitle: string;
    eventTargetIso: string;
    eventDurationHours: number;
    locationTitle: string;
    address: string;
    gardenAddress: string;
    coordinates: [number, number];
    navigationLinks: [NavigationLinkSlot, NavigationLinkSlot];
    nameQuestion: string;
    attendanceQuestion: string;
    attendYesLabel: string;
    attendNoLabel: string;
    memorialQuestion: string;
    memorialPlaceholder: string;
    submitLabel: string;
    submitNewLabel: string;
    successMessage: string;
  };
  stamp: {
    line1: string;
    line2: string;
    footer: string;
  };
  autoFlipSeconds: number;
  theme: {
    stageBg: string;
    persianCardBg: string;
    persianCardText: string;
    persianCardAccent: string;
    englishCardBg: string;
    englishCardText: string;
    englishCardAccent: string;
    englishRibbonBg: string;
    modalBg: string;
    modalText: string;
    modalAccent: string;
    modalDivider: string;
    stampAccent: string;
    controlsBg: string;
    controlsText: string;
  };
  assets: {
    bridalLaceBg: string;
    parchmentMarble: string;
    champagneLining: string;
    callaLily: string;
    whiteOrchid: string;
    goldenWaxSeal: string;
    persianCardBgImage: string;
    englishCardBgImage: string;
  };
  textLayout: CardTextLayout;
}

export type TextBlockId =
  | 'p_bismillah'
  | 'p_couple'
  | 'p_family'
  | 'p_poem'
  | 'p_note'
  | 'p_schedule'
  | 'e_dateRibbon'
  | 'e_kicker'
  | 'e_names'
  | 'e_fullDate'
  | 'e_address';

export interface TextLayoutStyle {
  x: number;
  y: number;
  fontScale: number;
  fontId: string;
}

export type CardTextLayout = Record<TextBlockId, TextLayoutStyle>;

export const TEXT_BLOCK_IDS: TextBlockId[] = [
  'p_bismillah',
  'p_couple',
  'p_family',
  'p_poem',
  'p_note',
  'p_schedule',
  'e_dateRibbon',
  'e_kicker',
  'e_names',
  'e_fullDate',
  'e_address',
];

export const DEFAULT_TEXT_LAYOUT: CardTextLayout = {
  p_bismillah: { x: 0, y: 0, fontScale: 1, fontId: '' },
  p_couple: { x: 0, y: 0, fontScale: 1, fontId: '' },
  p_family: { x: 0, y: 0, fontScale: 1, fontId: '' },
  p_poem: { x: 0, y: 0, fontScale: 1, fontId: '' },
  p_note: { x: 0, y: 0, fontScale: 1, fontId: '' },
  p_schedule: { x: 0, y: 0, fontScale: 1, fontId: '' },
  e_dateRibbon: { x: 0, y: 0, fontScale: 1, fontId: '' },
  e_kicker: { x: 0, y: 0, fontScale: 1, fontId: '' },
  e_names: { x: 0, y: 0, fontScale: 1, fontId: '' },
  e_fullDate: { x: 0, y: 0, fontScale: 1, fontId: '' },
  e_address: { x: 0, y: 0, fontScale: 1, fontId: '' },
};

export interface BuiltinFontOption {
  id: string;
  label: string;
  family: string;
}

export const BUILTIN_FONTS: BuiltinFontOption[] = [
  { id: '', label: 'فونت پیش‌فرض این بخش', family: '' },
  {
    id: 'builtin_nastaliq',
    label: 'خوشنویسی نستعلیق (پیش‌فرض شعر و نام)',
    family: "'IranNastaliq', 'Gulzar', 'Vazirmatn', serif",
  },
  { id: 'builtin_vazirmatn', label: 'وزیرمتن (ساده و خوانا)', family: "'Vazirmatn', sans-serif" },
  { id: 'builtin_lalezar', label: 'لاله‌زار (تیتر ضخیم فارسی)', family: "'Lalezar', 'Vazirmatn', sans-serif" },
  { id: 'builtin_amiri', label: 'امیری / نسخ کلاسیک', family: "'Amiri', 'Vazirmatn', serif" },
  { id: 'builtin_great_vibes', label: 'Great Vibes (دست‌نویس لاتین)', family: "'Great Vibes', cursive" },
  {
    id: 'builtin_cormorant',
    label: 'Cormorant Garamond (کلاسیک لاتین)',
    family: "'Cormorant Garamond', Georgia, serif",
  },
];

export const WEDDING_CONFIG: WeddingEventConfig = {
  title: 'کارت دعوت عروسی محمد و کوثر',
  englishFront: {
    dateLines: ['23', '12', '26'],
    kicker: 'Join us for the wedding of',
    brideName: 'Mohammad',
    groomName: 'Kowsar',
    fullDate: 'Wednesday, Dec 12, 2026',
    addressLine1: 'Jomhouri Boulevard,',
    addressLine2: 'Lotfi Restaurant',
  },
  persianBack: {
    bismillah: 'به نام ایزد یکتا',
    coupleNames: 'محمد و کوثر',
    familyNames: 'خرمائی - لاری بقال',
    poemLine1: 'عاشق همه سال مست و رسوا بادا',
    poemLine2: 'دیوانه و شوریده و شیدا بادا',
    invitationNote: 'لطف حضورتان در این شب زیبا موجب شادمانی است',
    dayOfWeek: 'چهارشنبه',
    jalaliDay: '۲',
    jalaliMonthYear: 'دی ۱۴۰۵',
    timeLabel: '۱۹:۳۰ الی ۲۱:۳۰',
    venueName: 'بلوار جمهوری ، رستوران لطفی',
  },
  detailsModal: {
    title: 'حتما اینجا کلیک کن❤️',
    welcomeLine1: 'به سنت عشق گرد هم می‌آییم',
    welcomeLine2: 'آنجا که دوست داشتن تنها کلام زندگی است',
    countdownTitle: 'تا شروع مراسم😍',
    eventTargetIso: '2026-12-23T20:00:00',
    eventDurationHours: 4,
    locationTitle: 'موقعیت مکانی رستوران',
    address: 'دزفول، بلوار جمهوری اسلامی، بین ابوریحان و 22 بهمن',
    gardenAddress: 'جاده شمس‌آباد، بعد از ترمینال مسافربری، روبه‌روی دزبار، نبش کوچه باغ',
    coordinates: [32.3653, 48.407876],
    navigationLinks: [
      { label: 'گوگل‌مپ', url: 'https://maps.app.goo.gl/mK6bApBzB6vQAk1y6' },
      { label: 'نشان', url: 'https://nshn.ir/rbZP8WW5qKOy' },
    ],
    nameQuestion: 'نام خود را وارد کنید',
    attendanceQuestion: 'آیا در مراسم ما شرکت می‌کنید؟',
    attendYesLabel: 'بله، شرکت می‌کنم',
    attendNoLabel: 'خیر، شرکت نمی‌کنم',
    memorialQuestion: 'به رسم یادبود، پیامی بنویسید',
    memorialPlaceholder: 'پیام خود را وارد کنید',
    submitLabel: 'ثبت اطلاعات',
    submitNewLabel: 'ثبت اطلاعات جدید',
    successMessage: 'ممنونیم که با عشق و نگاه زیباتون مهمان زندگی ما هستید🌴☀️',
  },
  stamp: {
    line1: 'عروسی',
    line2: 'محمد و کوثر',
    footer: 'خوشحالیم که شما رو در کنار خودمون داریم',
  },
  autoFlipSeconds: 10,
  theme: {
    stageBg: '#dedddc',
    persianCardBg: '#55191d',
    persianCardText: '#ffffff',
    persianCardAccent: '#ebd197',
    englishCardBg: '#f4efe6',
    englishCardText: '#6f5c54',
    englishCardAccent: '#ab8c4a',
    englishRibbonBg: '#ece4d7',
    modalBg: '#ffffff',
    modalText: '#383431',
    modalAccent: '#8cb68d',
    modalDivider: '#f3bd6d',
    stampAccent: '#b79348',
    controlsBg: '#ffffff',
    controlsText: '#231f1d',
  },
  assets: {
    bridalLaceBg: '/src/assets/images/bridal_lace_bg_1796879305154.jpg',
    parchmentMarble: '/src/assets/images/parchment_marble_tex_1796879307100.jpg',
    champagneLining: '/src/assets/images/champagne_satin_lining_1796879309479.jpg',
    callaLily: '/src/assets/images/calla_lily_watercolor_1796879307062.jpg',
    whiteOrchid: '',
    goldenWaxSeal: '/src/assets/images/golden_wax_seal_1796879309581.jpg',
    persianCardBgImage: '/assets/final/card-front.jpg',
    englishCardBgImage: '/assets/final/card-back.jpg',
  },
  textLayout: {
    p_bismillah: { x: 0, y: 0, fontScale: 1, fontId: '' },
    p_couple: { x: 3, y: 15, fontScale: 1.65, fontId: '' },
    p_family: { x: 0, y: 0, fontScale: 1.1, fontId: '' },
    p_poem: { x: 1, y: 1, fontScale: 1.25, fontId: '' },
    p_note: { x: -16, y: 7, fontScale: 1, fontId: '' },
    p_schedule: { x: -22, y: 3, fontScale: 1, fontId: '' },
    e_dateRibbon: { x: 0, y: 0, fontScale: 1, fontId: '' },
    e_kicker: { x: 95, y: 44, fontScale: 1, fontId: '' },
    e_names: { x: 58, y: 51, fontScale: 0.8, fontId: '' },
    e_fullDate: { x: 36, y: -6, fontScale: 1, fontId: '' },
    e_address: { x: 95, y: 0, fontScale: 1.5, fontId: '' },
  },
};

export const DEFAULT_CONFIG_SYNCED_AT_MS = Date.parse('2026-12-15T12:00:00.000Z');

export interface ThemePreset {
  id: string;
  label: string;
  theme: WeddingEventConfig['theme'];
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'original',
    label: 'طرح اصلی شیپوری',
    theme: { ...WEDDING_CONFIG.theme },
  },
  {
    id: 'emerald-ivory',
    label: 'زمردی و عاجی',
    theme: {
      stageBg: '#e4e7e2',
      persianCardBg: '#3f574b',
      persianCardText: '#faf9f6',
      persianCardAccent: '#e6c889',
      englishCardBg: '#f7f5f0',
      englishCardText: '#5c635d',
      englishCardAccent: '#9d7d3d',
      englishRibbonBg: '#e9ece6',
      modalBg: '#ffffff',
      modalText: '#2e3832',
      modalAccent: '#4f7a65',
      modalDivider: '#d6b26a',
      stampAccent: '#9d7d3d',
      controlsBg: '#ffffff',
      controlsText: '#25332b',
    },
  },
  {
    id: 'rose-champagne',
    label: 'رزگلد و شامپاینی',
    theme: {
      stageBg: '#ebe4e2',
      persianCardBg: '#8c7273',
      persianCardText: '#ffffff',
      persianCardAccent: '#f2d9b6',
      englishCardBg: '#faf6f4',
      englishCardText: '#7a6868',
      englishCardAccent: '#b07b6d',
      englishRibbonBg: '#f1e7e4',
      modalBg: '#ffffff',
      modalText: '#3e3232',
      modalAccent: '#a97b7c',
      modalDivider: '#dfad8c',
      stampAccent: '#b07b6d',
      controlsBg: '#ffffff',
      controlsText: '#3b2e2e',
    },
  },
  {
    id: 'midnight-gold',
    label: 'سرمه‌ای و طلایی',
    theme: {
      stageBg: '#dce0e6',
      persianCardBg: '#2e384a',
      persianCardText: '#f7f6f2',
      persianCardAccent: '#e6c57a',
      englishCardBg: '#f6f5f2',
      englishCardText: '#576070',
      englishCardAccent: '#9e7d36',
      englishRibbonBg: '#e7e9ee',
      modalBg: '#ffffff',
      modalText: '#272f3d',
      modalAccent: '#465d82',
      modalDivider: '#d8b467',
      stampAccent: '#9e7d36',
      controlsBg: '#ffffff',
      controlsText: '#1f2633',
    },
  },
];

export const OWNER_ADMIN_EMAIL = 'mmdgptt@gmail.com';

