import { TextBlockId, WeddingEventConfig } from '../data/weddingConfig';
import { UploadedFontItem } from '../utils/customFonts';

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

/**
 * Two-sided 570:810 wedding invitation card with smooth 3D Y-axis flip.
 * Displays pure full-bleed front and back card images without overlaid text or stickers.
 */
export function InvitationCard({
  config,
  width,
  height,
  isFlipped,
  interactive,
  onFlip,
  editMode = false,
}: InvitationCardProps) {
  const { assets, theme } = config;
  const hasPersianBgImage = Boolean(assets.persianCardBgImage);
  const hasEnglishBgImage = Boolean(assets.englishCardBgImage);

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
      {/* ================= BACK SIDE (IMAGE ONLY) ================= */}
      <div
        style={{
          transform: 'rotateY(180deg) translateZ(1px)',
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
          backgroundColor: theme.englishCardBg,
          pointerEvents: isFlipped ? 'auto' : 'none',
        }}
        className="backface-hidden absolute inset-0 overflow-hidden shadow-[0_18px_45px_rgba(45,38,30,0.28)]"
      >
        {hasEnglishBgImage && (
          <img
            src={assets.englishCardBgImage}
            alt="پشت کارت دعوت"
            referrerPolicy="no-referrer"
            data-testid="english-card-bg-image"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        )}
      </div>

      {/* ================= FRONT SIDE (IMAGE ONLY) ================= */}
      <div
        style={{
          transform: 'rotateY(0deg) translateZ(1px)',
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
          backgroundColor: theme.persianCardBg,
          pointerEvents: isFlipped ? 'none' : 'auto',
        }}
        className="backface-hidden absolute inset-0 overflow-hidden shadow-[0_18px_45px_rgba(45,38,30,0.32)]"
      >
        {hasPersianBgImage && (
          <img
            src={assets.persianCardBgImage}
            alt="روی کارت دعوت"
            referrerPolicy="no-referrer"
            data-testid="persian-card-bg-image"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        )}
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
          aria-label="پیش‌نمایش کارت دعوت"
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
          aria-label={isFlipped ? 'نمایش روی کارت دعوت' : 'نمایش پشت کارت دعوت'}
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

