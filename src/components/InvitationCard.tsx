import { WEDDING_CONFIG, WeddingEventConfig } from '../data/weddingConfig';
import { useTransparentCutout } from '../utils/imageCutout';

interface InvitationCardProps {
  config: WeddingEventConfig;
  width: number;
  height: number;
  isFlipped: boolean;
  interactive: boolean;
  onFlip: () => void;
}

/**
 * Two-sided 570:810 fine-art botanical wedding invitation card with smooth 3D Y-axis flip.
 * Front: Warm taupe-grey Persian calligraphy card.
 * Back: Minimalist English editorial cream card.
 */
export function InvitationCard({
  config,
  width,
  height,
  isFlipped,
  interactive,
  onFlip,
}: InvitationCardProps) {
  const { englishFront, persianBack, assets, theme } = config;
  const callaLilyCutout = useTransparentCutout(assets.callaLily || '', 238);
  const orchidCutout = useTransparentCutout(assets.whiteOrchid || '', 238);
  const isDefaultCalla = assets.callaLily === WEDDING_CONFIG.assets.callaLily;
  const isDefaultOrchid = assets.whiteOrchid === WEDDING_CONFIG.assets.whiteOrchid;
  const hasPersianBgImage = Boolean(assets.persianCardBgImage);
  const hasEnglishBgImage = Boolean(assets.englishCardBgImage);
  const isDefaultEnglishBg = assets.englishCardBgImage === WEDDING_CONFIG.assets.englishCardBgImage;
  const showCallaOnEnglish = Boolean(assets.callaLily) && (!isDefaultEnglishBg || !isDefaultCalla);
  const showOrchidOnEnglish =
    Boolean(assets.whiteOrchid) && (!isDefaultEnglishBg || !isDefaultOrchid);

  // Proportional font scale factor relative to reference 320px baseline width
  const scale = width / 320;

  return (
    <div
      style={{
        width: `${width}px`,
        height: `${height}px`,
        perspective: '1400px',
      }}
      className="relative"
    >
      <button
        type="button"
        onClick={interactive ? onFlip : undefined}
        disabled={!interactive}
        aria-label={isFlipped ? 'نمایش روی فارسی کارت دعوت' : 'نمایش پشت انگلیسی کارت دعوت'}
        data-testid="invitation-card"
        data-flipped={isFlipped ? 'true' : 'false'}
        className={`relative block h-full w-full rounded-[2px] border-0 bg-transparent p-0 text-start focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a88948] ${
          interactive ? 'cursor-pointer' : 'cursor-default'
        }`}
      >
        <div
          style={{
            transform: `rotateY(${isFlipped ? 180 : 0}deg)`,
            transition: 'transform 950ms cubic-bezier(0.45, 0.05, 0.2, 1)',
            transformStyle: 'preserve-3d',
            WebkitTransformStyle: 'preserve-3d',
          }}
          className="preserve-3d relative h-full w-full"
        >
          {/* ================= BACK SIDE (ENGLISH EDITORIAL) ================= */}
          <div
            dir="ltr"
            style={{
              transform: 'rotateY(180deg) translateZ(1px)',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              backgroundColor: theme.englishCardBg,
              color: theme.englishCardText,
            }}
            className="backface-hidden absolute inset-0 overflow-hidden shadow-[0_18px_45px_rgba(45,38,30,0.28)]"
          >
            {/* Customizable Back (English) Card Background Image */}
            {hasEnglishBgImage ? (
              <img
                src={assets.englishCardBgImage}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                data-testid="english-card-bg-image"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              /* Subtle paper fiber grain sheen when using solid color */
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-45"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 22% 18%, rgba(255,255,255,0.85), transparent 55%), radial-gradient(circle at 80% 82%, rgba(214,205,193,0.45), transparent 55%)',
                }}
              />
            )}

            {/* Top-right soft arched vertical date ribbon */}
            <div
              style={{
                top: '0px',
                right: `${Math.round(38 * scale)}px`,
                width: `${Math.round(54 * scale)}px`,
                paddingTop: `${Math.round(22 * scale)}px`,
                paddingBottom: `${Math.round(16 * scale)}px`,
                borderBottomLeftRadius: `${Math.round(28 * scale)}px`,
                borderBottomRightRadius: `${Math.round(28 * scale)}px`,
                fontVariantNumeric: 'lining-nums tabular-nums',
                backgroundColor: `${theme.englishRibbonBg}e6`,
                color: theme.englishCardText,
              }}
              className="absolute z-10 flex flex-col items-center justify-center font-editorial-serif font-semibold leading-[1.16] tracking-wide"
            >
              {englishFront.dateLines.map((part, idx) => (
                <span key={`${idx}-${part}`} style={{ fontSize: `${Math.round(22 * scale)}px` }}>
                  {part}
                </span>
              ))}
            </div>

            {/* Outer hairline architectural frame */}
            <div
              style={{
                inset: `${Math.round(18 * scale)}px`,
                borderColor: `${theme.englishCardText}55`,
              }}
              className="pointer-events-none absolute border"
            >
              <div
                style={{
                  bottom: `${Math.round(108 * scale)}px`,
                  backgroundColor: `${theme.englishCardText}55`,
                }}
                className="absolute left-0 right-0 h-px"
              />
              <div
                style={{
                  bottom: `${Math.round(70 * scale)}px`,
                  backgroundColor: `${theme.englishCardText}55`,
                }}
                className="absolute left-0 right-0 h-px"
              />
            </div>

            {/* Top-left Watercolor Calla Lily (optional; hidden when default botanical English bg is active unless customized) */}
            {showCallaOnEnglish && (
              <img
                src={callaLilyCutout}
                alt="گل شیپوری آبرنگی"
                referrerPolicy="no-referrer"
                style={{
                  top: `${Math.round(8 * scale)}px`,
                  left: `${Math.round(-36 * scale)}px`,
                  width: `${Math.round(182 * scale)}px`,
                  height: `${Math.round(182 * scale)}px`,
                  transform: 'rotate(-8deg)',
                  filter: isDefaultCalla ? 'saturate(0.18) contrast(1.06)' : undefined,
                }}
                className="pointer-events-none absolute z-20 object-contain"
              />
            )}

            {/* Bottom-right Watercolor White Orchids (optional; hidden when default botanical English bg is active unless customized) */}
            {showOrchidOnEnglish && (
              <img
                src={orchidCutout}
                alt="گل ارکیده سفید آبرنگی"
                referrerPolicy="no-referrer"
                style={{
                  bottom: `${Math.round(-22 * scale)}px`,
                  right: `${Math.round(-52 * scale)}px`,
                  width: `${Math.round(196 * scale)}px`,
                  height: `${Math.round(196 * scale)}px`,
                  filter: isDefaultOrchid ? 'saturate(0.16) contrast(1.05)' : undefined,
                }}
                className="pointer-events-none absolute z-20 object-contain"
              />
            )}

            {/* Center English Typography */}
            <div
              style={{
                paddingTop: `${Math.round(162 * scale)}px`,
                paddingLeft: `${Math.round((isDefaultEnglishBg ? 44 : 34) * scale)}px`,
                paddingRight: `${Math.round(34 * scale)}px`,
                textShadow: hasEnglishBgImage ? '0 1px 10px rgba(246,242,235,0.88)' : undefined,
              }}
              className="relative z-10 flex h-full flex-col justify-between"
            >
              <div className="flex flex-col items-start">
                <p
                  style={{
                    fontSize: `${Math.round(12.5 * scale)}px`,
                    color: theme.englishCardText,
                  }}
                  className="font-editorial-serif font-medium tracking-[0.02em] opacity-95"
                >
                  {englishFront.kicker}
                </p>

                <div
                  style={{
                    marginTop: `${Math.round(6 * scale)}px`,
                    lineHeight: 0.96,
                    color: theme.englishCardAccent,
                  }}
                  className="font-script-gold"
                >
                  <div style={{ fontSize: `${Math.round(52 * scale)}px` }}>
                    {englishFront.brideName}
                  </div>
                  <div
                    style={{
                      fontSize: `${Math.round(52 * scale)}px`,
                      marginTop: `${Math.round(-4 * scale)}px`,
                      paddingLeft: `${Math.round(8 * scale)}px`,
                    }}
                  >
                    {englishFront.groomName}
                  </div>
                </div>
              </div>

              {/* Date strip & Address footer */}
              <div style={{ paddingBottom: `${Math.round(28 * scale)}px` }}>
                <div
                  style={{
                    height: `${Math.round(38 * scale)}px`,
                    fontSize: `${Math.round(13.5 * scale)}px`,
                    paddingRight: `${Math.round((isDefaultEnglishBg ? 0 : 34) * scale)}px`,
                    fontVariantNumeric: 'lining-nums',
                    color: theme.englishCardText,
                  }}
                  className="flex items-center justify-center font-editorial-serif font-semibold tracking-[0.02em]"
                >
                  {englishFront.fullDate}
                </div>
                <div
                  style={{
                    height: `${Math.round(56 * scale)}px`,
                    paddingTop: `${Math.round(10 * scale)}px`,
                    fontSize: `${Math.round(10.5 * scale)}px`,
                    fontVariantNumeric: 'lining-nums',
                    color: theme.englishCardText,
                  }}
                  className="flex flex-col justify-center font-editorial-serif font-medium leading-[1.45] opacity-95"
                >
                  <span>{englishFront.addressLine1}</span>
                  <span>{englishFront.addressLine2}</span>
                </div>
              </div>
            </div>
          </div>

          {/* ================= FRONT SIDE (PERSIAN CALLIGRAPHY) ================= */}
          <div
            dir="rtl"
            style={{
              transform: 'rotateY(0deg) translateZ(1px)',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              backgroundColor: theme.persianCardBg,
              color: theme.persianCardText,
            }}
            className="backface-hidden absolute inset-0 overflow-hidden shadow-[0_18px_45px_rgba(45,38,30,0.32)]"
          >
            {/* Customizable Front (Persian) Card Background Image */}
            {hasPersianBgImage ? (
              <img
                src={assets.persianCardBgImage}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                data-testid="persian-card-bg-image"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <>
                {/* Soft warm ambient vignette on solid-color front card */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 44%, rgba(255,248,236,0.12), rgba(74,67,62,0.18) 88%)',
                  }}
                />

                {/* Fine inset architectural border */}
                <div
                  style={{
                    inset: `${Math.round(18 * scale)}px`,
                    borderColor: `${theme.persianCardText}66`,
                  }}
                  className="pointer-events-none absolute border"
                />
              </>
            )}

            {/* Top-left luminous Calla Lily (optional) */}
            {assets.callaLily && (
              <img
                src={callaLilyCutout}
                alt="گل شیپوری"
                referrerPolicy="no-referrer"
                style={{
                  top: `${Math.round(6 * scale)}px`,
                  left: `${Math.round(-40 * scale)}px`,
                  width: `${Math.round(174 * scale)}px`,
                  height: `${Math.round(174 * scale)}px`,
                  transform: 'rotate(-8deg)',
                  filter: isDefaultCalla
                    ? 'saturate(0.12) brightness(1.06) contrast(1.04)'
                    : undefined,
                }}
                className="pointer-events-none absolute z-20 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.14)]"
              />
            )}

            {/* Bottom-right luminous White Orchids (optional) */}
            {assets.whiteOrchid && (
              <img
                src={orchidCutout}
                alt="گل ارکیده"
                referrerPolicy="no-referrer"
                style={{
                  bottom: `${Math.round(-26 * scale)}px`,
                  right: `${Math.round(-62 * scale)}px`,
                  width: `${Math.round(176 * scale)}px`,
                  height: `${Math.round(176 * scale)}px`,
                  filter: isDefaultOrchid
                    ? 'saturate(0.12) brightness(1.06) contrast(1.04)'
                    : undefined,
                }}
                className="pointer-events-none absolute z-20 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.14)]"
              />
            )}

            {/* Persian Calligraphy Content */}
            <div
              style={{
                padding: `${Math.round(36 * scale)}px ${Math.round(28 * scale)}px ${Math.round(30 * scale)}px`,
              }}
              className="relative z-30 flex h-full flex-col items-center justify-between text-center"
            >
              {/* Top-right Bismillah */}
              <div
                style={{
                  fontSize: `${Math.round(12.5 * scale)}px`,
                  paddingRight: `${Math.round(20 * scale)}px`,
                  color: theme.persianCardText,
                }}
                className="w-full text-right font-persian-calligraphy tracking-wide opacity-90"
              >
                {persianBack.bismillah}
              </div>

              {/* Couple names + family names */}
              <div style={{ marginTop: `${Math.round(-8 * scale)}px` }} className="w-full">
                <div
                  style={{
                    fontSize: `${Math.round(32 * scale)}px`,
                    textShadow: '0 2px 14px rgba(236, 206, 140, 0.35)',
                    color: theme.persianCardAccent,
                  }}
                  className="font-persian-calligraphy leading-[1.45]"
                >
                  {persianBack.coupleNames}
                </div>
                <div
                  style={{
                    fontSize: `${Math.round(11 * scale)}px`,
                    marginTop: `${Math.round(2 * scale)}px`,
                    color: theme.persianCardText,
                  }}
                  className="font-persian-serif opacity-80"
                >
                  {persianBack.familyNames}
                </div>
              </div>

              {/* Poetic Persian couplet */}
              <div
                style={{
                  fontSize: `${Math.round(19 * scale)}px`,
                  lineHeight: 1.9,
                  textShadow: '0 1px 10px rgba(0,0,0,0.18)',
                  color: theme.persianCardText,
                }}
                className="font-persian-calligraphy"
              >
                <p>{persianBack.poemLine1}</p>
                <p>{persianBack.poemLine2}</p>
              </div>

              {/* Invitation note */}
              <p
                style={{
                  fontSize: `${Math.round(11.5 * scale)}px`,
                  color: theme.persianCardText,
                }}
                className="font-persian-serif opacity-90"
              >
                {persianBack.invitationNote}
              </p>

              {/* 3-Column Schedule + Venue */}
              <div className="w-full">
                <div
                  style={{ gap: `${Math.round(12 * scale)}px` }}
                  className="flex items-center justify-center"
                >
                  <span
                    style={{
                      fontSize: `${Math.round(13.5 * scale)}px`,
                      color: theme.persianCardText,
                    }}
                    className="font-persian font-medium opacity-95"
                  >
                    {persianBack.dayOfWeek}
                  </span>

                  <div
                    style={{
                      paddingLeft: `${Math.round(12 * scale)}px`,
                      paddingRight: `${Math.round(12 * scale)}px`,
                      borderColor: `${theme.persianCardText}a6`,
                    }}
                    className="flex flex-col items-center border-x leading-tight"
                  >
                    <span
                      style={{
                        fontSize: `${Math.round(22 * scale)}px`,
                        color: theme.persianCardAccent,
                      }}
                      className="font-persian font-bold tabular-nums"
                    >
                      {persianBack.jalaliDay}
                    </span>
                    <span
                      style={{
                        fontSize: `${Math.round(10 * scale)}px`,
                        color: theme.persianCardText,
                      }}
                      className="font-persian opacity-90"
                    >
                      {persianBack.jalaliMonthYear}
                    </span>
                  </div>

                  <span
                    style={{
                      fontSize: `${Math.round(13.5 * scale)}px`,
                      color: theme.persianCardText,
                    }}
                    className="font-persian font-medium opacity-95"
                  >
                    {persianBack.timeLabel}
                  </span>
                </div>

                <div
                  style={{
                    marginTop: `${Math.round(12 * scale)}px`,
                    fontSize: `${Math.round(12.5 * scale)}px`,
                    color: theme.persianCardText,
                  }}
                  className="font-persian font-medium opacity-95"
                >
                  {persianBack.venueName}
                </div>
              </div>
            </div>
          </div>
        </div>
      </button>
    </div>
  );
}
