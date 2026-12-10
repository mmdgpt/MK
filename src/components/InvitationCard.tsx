import { PointerEvent as ReactPointerEvent, useRef } from 'react';
import {
  DEFAULT_TEXT_LAYOUT,
  TextBlockId,
  TextLayoutStyle,
  WEDDING_CONFIG,
  WeddingEventConfig,
} from '../data/weddingConfig';
import { resolveFontFamily, UploadedFontItem } from '../utils/customFonts';
import { useTransparentCutout } from '../utils/imageCutout';

interface InvitationCardProps {
  config: WeddingEventConfig;
  width: number;
  height: number;
  isFlipped: boolean;
  interactive: boolean;
  onFlip: () => void;
  customFonts?: UploadedFontItem[];
  editMode?: boolean;
  selectedBlockId?: TextBlockId | null;
  onSelectBlock?: (id: TextBlockId) => void;
  onMoveBlock?: (id: TextBlockId, x: number, y: number) => void;
}

interface ActiveDragState {
  id: TextBlockId;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
}

/**
 * Two-sided 570:810 fine-art botanical wedding invitation card with smooth 3D Y-axis flip.
 * Supports per-block draggable positioning, font scale, and built-in/uploaded custom fonts.
 */
export function InvitationCard({
  config,
  width,
  height,
  isFlipped,
  interactive,
  onFlip,
  customFonts = [],
  editMode = false,
  selectedBlockId = null,
  onSelectBlock,
  onMoveBlock,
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

  // Proportional scale factor relative to reference 320px baseline width
  const scale = width / 320;

  const dragRef = useRef<ActiveDragState | null>(null);

  const getLayout = (id: TextBlockId): TextLayoutStyle =>
    config.textLayout?.[id] ?? DEFAULT_TEXT_LAYOUT[id];

  const getBlockTransform = (id: TextBlockId): string | undefined => {
    const lay = getLayout(id);
    if (lay.x === 0 && lay.y === 0) return undefined;
    return `translate3d(${Math.round(lay.x * scale)}px, ${Math.round(lay.y * scale)}px, 0)`;
  };

  const getBlockFontFamily = (id: TextBlockId): string | undefined => {
    const lay = getLayout(id);
    return resolveFontFamily(lay.fontId, customFonts);
  };

  const getBlockScale = (id: TextBlockId): number => getLayout(id).fontScale || 1;

  const handlePointerDown = (e: ReactPointerEvent<HTMLElement>, id: TextBlockId) => {
    if (!editMode) return;
    e.stopPropagation();
    e.preventDefault();
    onSelectBlock?.(id);
    const lay = getLayout(id);
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: lay.x,
      startY: lay.y,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if synthetic event has no active pointer
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLElement>, id: TextBlockId) => {
    if (!editMode || !dragRef.current) return;
    const active = dragRef.current;
    if (active.id !== id || active.pointerId !== e.pointerId) return;
    const dx = Math.round((e.clientX - active.startClientX) / scale);
    const dy = Math.round((e.clientY - active.startClientY) / scale);
    const nextX = Math.max(-150, Math.min(150, active.startX + dx));
    const nextY = Math.max(-220, Math.min(220, active.startY + dy));
    onMoveBlock?.(id, nextX, nextY);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    if (!dragRef.current) return;
    if (dragRef.current.pointerId === e.pointerId) {
      dragRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
    }
  };

  const blockEditProps = (id: TextBlockId) => {
    if (!editMode) return {};
    return {
      'data-block-id': id,
      title: 'برای جابجایی کلیک کنید و بکشید',
      onPointerDown: (e: ReactPointerEvent<HTMLElement>) => handlePointerDown(e, id),
      onPointerMove: (e: ReactPointerEvent<HTMLElement>) => handlePointerMove(e, id),
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerUp,
    };
  };

  const blockEditClass = (id: TextBlockId): string => {
    if (!editMode) return '';
    const isSelected = selectedBlockId === id;
    return `cursor-grab active:cursor-grabbing select-none touch-none rounded-[4px] transition-shadow ${
      isSelected
        ? 'ring-2 ring-[#d4af37] ring-offset-2 ring-offset-transparent shadow-[0_0_0_4px_rgba(212,175,55,0.18)]'
        : 'hover:ring-1 hover:ring-dashed hover:ring-[#d4af37]/80'
    }`;
  };

  // Precompute block scales & fonts
  const fsDateRibbon = getBlockScale('e_dateRibbon');
  const fsKicker = getBlockScale('e_kicker');
  const fsNames = getBlockScale('e_names');
  const fsFullDate = getBlockScale('e_fullDate');
  const fsAddress = getBlockScale('e_address');

  const fsBismillah = getBlockScale('p_bismillah');
  const fsCouple = getBlockScale('p_couple');
  const fsFamily = getBlockScale('p_family');
  const fsPoem = getBlockScale('p_poem');
  const fsNote = getBlockScale('p_note');
  const fsSchedule = getBlockScale('p_schedule');

  const cardInner = (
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
          pointerEvents: isFlipped ? 'auto' : 'none',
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
          {...blockEditProps('e_dateRibbon')}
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
            transform: getBlockTransform('e_dateRibbon'),
            fontFamily: getBlockFontFamily('e_dateRibbon'),
          }}
          className={`absolute flex flex-col items-center justify-center font-editorial-serif font-semibold leading-[1.16] tracking-wide ${
            editMode ? 'z-30' : 'z-10'
          } ${blockEditClass('e_dateRibbon')}`}
        >
          {englishFront.dateLines.map((part, idx) => (
            <span
              key={`${idx}-${part}`}
              style={{ fontSize: `${Math.round(22 * scale * fsDateRibbon)}px` }}
            >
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

        {/* Top-left Watercolor Calla Lily */}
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

        {/* Bottom-right Watercolor White Orchids */}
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
          className={`relative flex h-full flex-col justify-between ${editMode ? 'z-30' : 'z-10'}`}
        >
          <div className="flex flex-col items-start">
            <p
              {...blockEditProps('e_kicker')}
              style={{
                fontSize: `${Math.round(12.5 * scale * fsKicker)}px`,
                color: theme.englishCardText,
                transform: getBlockTransform('e_kicker'),
                fontFamily: getBlockFontFamily('e_kicker'),
              }}
              className={`font-editorial-serif font-medium tracking-[0.02em] opacity-95 ${blockEditClass(
                'e_kicker'
              )}`}
            >
              {englishFront.kicker}
            </p>

            <div
              {...blockEditProps('e_names')}
              style={{
                marginTop: `${Math.round(6 * scale)}px`,
                lineHeight: 0.96,
                color: theme.englishCardAccent,
                transform: getBlockTransform('e_names'),
                fontFamily: getBlockFontFamily('e_names'),
              }}
              className={`font-script-gold ${blockEditClass('e_names')}`}
            >
              <div style={{ fontSize: `${Math.round(52 * scale * fsNames)}px` }}>
                {englishFront.brideName}
              </div>
              <div
                style={{
                  fontSize: `${Math.round(52 * scale * fsNames)}px`,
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
              {...blockEditProps('e_fullDate')}
              style={{
                height: `${Math.round(38 * scale)}px`,
                fontSize: `${Math.round(13.5 * scale * fsFullDate)}px`,
                paddingRight: `${Math.round((isDefaultEnglishBg ? 0 : 34) * scale)}px`,
                fontVariantNumeric: 'lining-nums',
                color: theme.englishCardText,
                transform: getBlockTransform('e_fullDate'),
                fontFamily: getBlockFontFamily('e_fullDate'),
              }}
              className={`flex items-center justify-center font-editorial-serif font-semibold tracking-[0.02em] ${blockEditClass(
                'e_fullDate'
              )}`}
            >
              {englishFront.fullDate}
            </div>
            <div
              {...blockEditProps('e_address')}
              style={{
                height: `${Math.round(56 * scale)}px`,
                paddingTop: `${Math.round(10 * scale)}px`,
                fontSize: `${Math.round(10.5 * scale * fsAddress)}px`,
                fontVariantNumeric: 'lining-nums',
                color: theme.englishCardText,
                transform: getBlockTransform('e_address'),
                fontFamily: getBlockFontFamily('e_address'),
              }}
              className={`flex flex-col justify-center font-editorial-serif font-medium leading-[1.45] opacity-95 ${blockEditClass(
                'e_address'
              )}`}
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
          pointerEvents: isFlipped ? 'none' : 'auto',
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
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% 44%, rgba(255,248,236,0.12), rgba(74,67,62,0.18) 88%)',
              }}
            />
            <div
              style={{
                inset: `${Math.round(18 * scale)}px`,
                borderColor: `${theme.persianCardText}66`,
              }}
              className="pointer-events-none absolute border"
            />
          </>
        )}

        {/* Top-left luminous Calla Lily */}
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

        {/* Bottom-right luminous White Orchids */}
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
            {...blockEditProps('p_bismillah')}
            style={{
              fontSize: `${Math.round(12.5 * scale * fsBismillah)}px`,
              paddingRight: `${Math.round(20 * scale)}px`,
              color: theme.persianCardText,
              transform: getBlockTransform('p_bismillah'),
              fontFamily: getBlockFontFamily('p_bismillah'),
            }}
            className={`w-full text-right font-persian-calligraphy tracking-wide opacity-90 ${blockEditClass(
              'p_bismillah'
            )}`}
          >
            {persianBack.bismillah}
          </div>

          {/* Couple names + family names */}
          <div style={{ marginTop: `${Math.round(-8 * scale)}px` }} className="w-full">
            <div
              {...blockEditProps('p_couple')}
              style={{
                fontSize: `${Math.round(32 * scale * fsCouple)}px`,
                textShadow: '0 2px 14px rgba(236, 206, 140, 0.35)',
                color: theme.persianCardAccent,
                transform: getBlockTransform('p_couple'),
                fontFamily: getBlockFontFamily('p_couple'),
              }}
              className={`font-persian-calligraphy leading-[1.45] ${blockEditClass('p_couple')}`}
            >
              {persianBack.coupleNames}
            </div>
            <div
              {...blockEditProps('p_family')}
              style={{
                fontSize: `${Math.round(11 * scale * fsFamily)}px`,
                marginTop: `${Math.round(2 * scale)}px`,
                color: theme.persianCardText,
                transform: getBlockTransform('p_family'),
                fontFamily: getBlockFontFamily('p_family'),
              }}
              className={`font-persian-serif opacity-80 ${blockEditClass('p_family')}`}
            >
              {persianBack.familyNames}
            </div>
          </div>

          {/* Poetic Persian couplet */}
          <div
            {...blockEditProps('p_poem')}
            style={{
              fontSize: `${Math.round(19 * scale * fsPoem)}px`,
              lineHeight: 1.9,
              textShadow: '0 1px 10px rgba(0,0,0,0.18)',
              color: theme.persianCardText,
              transform: getBlockTransform('p_poem'),
              fontFamily: getBlockFontFamily('p_poem'),
            }}
            className={`font-persian-calligraphy ${blockEditClass('p_poem')}`}
          >
            <p>{persianBack.poemLine1}</p>
            <p>{persianBack.poemLine2}</p>
          </div>

          {/* Invitation note */}
          <p
            {...blockEditProps('p_note')}
            style={{
              fontSize: `${Math.round(11.5 * scale * fsNote)}px`,
              color: theme.persianCardText,
              transform: getBlockTransform('p_note'),
              fontFamily: getBlockFontFamily('p_note'),
            }}
            className={`font-persian-serif opacity-90 ${blockEditClass('p_note')}`}
          >
            {persianBack.invitationNote}
          </p>

          {/* 3-Column Schedule + Venue */}
          <div
            {...blockEditProps('p_schedule')}
            style={{
              transform: getBlockTransform('p_schedule'),
              fontFamily: getBlockFontFamily('p_schedule'),
            }}
            className={`w-full ${blockEditClass('p_schedule')}`}
          >
            <div
              style={{ gap: `${Math.round(12 * scale)}px` }}
              className="flex items-center justify-center"
            >
              <span
                style={{
                  fontSize: `${Math.round(13.5 * scale * fsSchedule)}px`,
                  color: theme.persianCardText,
                  fontFamily: getBlockFontFamily('p_schedule'),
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
                    fontSize: `${Math.round(22 * scale * fsSchedule)}px`,
                    color: theme.persianCardAccent,
                    fontFamily: getBlockFontFamily('p_schedule'),
                  }}
                  className="font-persian font-bold tabular-nums"
                >
                  {persianBack.jalaliDay}
                </span>
                <span
                  style={{
                    fontSize: `${Math.round(10 * scale * fsSchedule)}px`,
                    color: theme.persianCardText,
                    fontFamily: getBlockFontFamily('p_schedule'),
                  }}
                  className="font-persian opacity-90"
                >
                  {persianBack.jalaliMonthYear}
                </span>
              </div>

              <span
                style={{
                  fontSize: `${Math.round(13.5 * scale * fsSchedule)}px`,
                  color: theme.persianCardText,
                  fontFamily: getBlockFontFamily('p_schedule'),
                }}
                className="font-persian font-medium opacity-95"
              >
                {persianBack.timeLabel}
              </span>
            </div>

            <div
              style={{
                marginTop: `${Math.round(12 * scale)}px`,
                fontSize: `${Math.round(12.5 * scale * fsSchedule)}px`,
                color: theme.persianCardText,
                fontFamily: getBlockFontFamily('p_schedule'),
              }}
              className="font-persian font-medium opacity-95"
            >
              {persianBack.venueName}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div
      style={{
        width: `${width}px`,
        height: `${height}px`,
        perspective: '1400px',
      }}
      className="relative"
    >
      {editMode ? (
        <div
          role="region"
          aria-label="بوم تعاملی جابجایی متن‌های کارت دعوت"
          data-testid="invitation-card-editor"
          data-flipped={isFlipped ? 'true' : 'false'}
          className="relative block h-full w-full rounded-[2px] text-start"
        >
          {cardInner}
        </div>
      ) : (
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
          {cardInner}
        </button>
      )}
    </div>
  );
}
