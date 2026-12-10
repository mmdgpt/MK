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
    coordinates: [number, number];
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
  autoFlipSeconds: number;
  assets: {
    bridalLaceBg: string;
    parchmentMarble: string;
    champagneLining: string;
    callaLily: string;
    whiteOrchid: string;
    goldenWaxSeal: string;
  };
}

export const WEDDING_CONFIG: WeddingEventConfig = {
  title: 'کارت دعوت عروسی طرح گل شیپوری',
  englishFront: {
    dateLines: ['12', '04', '26'],
    kicker: 'Join us for the wedding of',
    brideName: 'Maryam',
    groomName: 'Alireza',
    fullDate: 'Saturday, June 12, 2026',
    addressLine1: 'Anywhere St., Any City 123',
    addressLine2: 'ST 12345',
  },
  persianBack: {
    bismillah: 'به نام ایزد یکتا',
    coupleNames: 'فاطمه و محمد',
    familyNames: 'نام خانوادگی - نام خانوادگی',
    poemLine1: 'عاشق همه سال مست و رسوا بادا',
    poemLine2: 'دیوانه و شوریده و شیدا بادا',
    invitationNote: 'لطف حضورتان در این شب زیبا موجب شادمانی است',
    dayOfWeek: 'پنج‌شنبه',
    jalaliDay: '۲۱',
    jalaliMonthYear: 'خرداد ۱۴۰۵',
    timeLabel: 'ساعت ۱۹',
    venueName: 'تالار ایرانیان',
  },
  detailsModal: {
    title: 'اطلاعات مراسم',
    welcomeLine1: 'به سنت عشق گرد هم می‌آییم',
    welcomeLine2: 'آنجا که دوست داشتن تنها کلام زندگی است',
    countdownTitle: 'زمان باقی‌مانده',
    eventTargetIso: '2026-12-24T18:00:00',
    eventDurationHours: 4,
    locationTitle: 'موقعیت مکانی',
    address: 'تهران، میدان آزادی، خیابان آزادی، تالار آزادی',
    coordinates: [35.69979085412715, 51.33798480033875],
    nameQuestion: 'نام خود را وارد کنید',
    attendanceQuestion: 'آیا در مراسم ما شرکت می‌کنید؟',
    attendYesLabel: 'بله، شرکت می‌کنم',
    attendNoLabel: 'خیر، شرکت نمی‌کنم',
    memorialQuestion: 'به رسم یادبود، پیامی بنویسید',
    memorialPlaceholder: 'پیام خود را وارد کنید',
    submitLabel: 'ثبت اطلاعات',
    submitNewLabel: 'ثبت اطلاعات جدید',
    successMessage: 'اطلاعات با موفقیت ثبت شد',
  },
  autoFlipSeconds: 5,
  assets: {
    bridalLaceBg: '/src/assets/images/bridal_lace_bg_1796879305154.jpg',
    parchmentMarble: '/src/assets/images/parchment_marble_tex_1796879307100.jpg',
    champagneLining: '/src/assets/images/champagne_satin_lining_1796879309479.jpg',
    callaLily: '/src/assets/images/calla_lily_watercolor_1796879307062.jpg',
    whiteOrchid: '/src/assets/images/white_orchid_watercolor_1796879309414.jpg',
    goldenWaxSeal: '/src/assets/images/golden_wax_seal_1796879309581.jpg',
  },
};

export interface MemorialSticker {
  id: string;
  label: string;
  text: string;
  accent: string;
}

export const MEMORIAL_STICKERS: MemorialSticker[] = [
  { id: 'congrats', label: 'پیوندتان مبارک', text: 'پیوندتان مبارک و پایدار باد', accent: '#B89552' },
  { id: 'love', label: 'عشق جاودان', text: 'با آرزوی بهترین روزها و عشق جاودان', accent: '#A65D6D' },
  { id: 'rings', label: 'خوشبخت باشید', text: 'خوشبختی و آرامش همیشگی برایتان آرزومندم', accent: '#6B8F71' },
  { id: 'flowers', label: 'سبز باشید', text: 'زندگی‌تان پر از گل و لبخند و برکت باد', accent: '#8A7968' },
];
