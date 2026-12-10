import { WeddingEventConfig } from '../data/weddingConfig';
import { StageDimensions } from '../utils/countdown';
import { UploadedFontItem } from '../utils/customFonts';
import { useTransparentCutout } from '../utils/imageCutout';
import { InvitationCard } from './InvitationCard';

export type EnvelopePhase = 'closed' | 'opening-flap' | 'card-rising' | 'open';

interface EnvelopeSceneProps {
  config: WeddingEventConfig;
  dimensions: StageDimensions;
  phase: EnvelopePhase;
  envelopeFlipped: boolean;
  cardFlipped: boolean;
  customFonts?: UploadedFontItem[];
  onOpenEnvelope: () => void;
  onCloseEnvelope: () => void;
  onFlipCard: () => void;
}

/**
 * 3D layered parchment marble envelope & animated card-extraction choreography:
 * 1. Closed: Centered marble envelope with golden wax seal (back) and perforated postage stamp (front).
 * 2. opening-flap: Top triangular flap rotates 180° in 3D revealing champagne satin lining.
 * 3. card-rising: Card slides upward at a slight angle out of the envelope pocket.
 * 4. open: Card swaps in front & glides dead-center at full size while open envelope tilts clockwise behind it.
 */
export function EnvelopeScene({
  config,
  dimensions,
  phase,
  envelopeFlipped,
  cardFlipped,
  customFonts = [],
  onOpenEnvelope,
  onCloseEnvelope,
  onFlipCard,
}: EnvelopeSceneProps) {
  const { assets, stamp } = config;
  const waxSealCutout = useTransparentCutout(assets.goldenWaxSeal, 206);

  const { envelopeWidth, envelopeHeight, cardWidth, cardHeight } = dimensions;
  const isClosed = phase === 'closed';
  const flapIsOpen = phase !== 'closed';
  const isCardRising = phase === 'card-rising';
  const isOpen = phase === 'open';

  // How big the card looks while tucked inside the envelope pocket before rising
  const tuckedScale = Math.min((envelopeWidth * 0.72) / cardWidth, (envelopeHeight * 0.86) / cardHeight);

  // Envelope container transform across phases
  const envelopeTransform = isOpen
    ? 'translate3d(2%, 14%, 0) rotate(21deg) scale(1.03)'
    : isCardRising
    ? 'translate3d(0, 12%, 0) rotate(0deg) scale(0.98)'
    : 'translate3d(0, 0, 0) rotate(0deg) scale(1)';

  // Card wrapper transform across phases
  let cardTransform = `translate3d(0, 6px, 0) rotate(0deg) scale(${tuckedScale.toFixed(3)})`;
  let cardOpacity = 0;
  let cardZIndex = 12;

  if (phase === 'opening-flap') {
    cardTransform = `translate3d(0, 0px, 0) rotate(-3deg) scale(${tuckedScale.toFixed(3)})`;
    cardOpacity = 1;
    cardZIndex = 12;
  } else if (phase === 'card-rising') {
    cardTransform = `translate3d(-6px, ${-Math.round(envelopeHeight * 0.66)}px, 0) rotate(-14deg) scale(${(
      tuckedScale * 1.18
    ).toFixed(3)})`;
    cardOpacity = 1;
    cardZIndex = 14;
  } else if (phase === 'open') {
    cardTransform = 'translate3d(0, -14px, 0) rotate(0deg) scale(1)';
    cardOpacity = 1;
    cardZIndex = 35;
  }

  return (
    <div
      data-testid="envelope-scene"
      data-phase={phase}
      className="relative flex h-full w-full items-center justify-center"
      style={{ perspective: '1800px' }}
    >
      {/* ===================== ENVELOPE WRAPPER ===================== */}
      <div
        style={{
          width: `${envelopeWidth}px`,
          height: `${envelopeHeight}px`,
          transform: envelopeTransform,
          transition: 'transform 900ms cubic-bezier(0.32, 0.72, 0.18, 1)',
          zIndex: 10,
        }}
        className="preserve-3d relative"
      >
        {/* 3D Y-flip body (only rotates when closed to inspect the postage stamp address side) */}
        <div
          style={{
            transform: `rotateY(${isClosed && envelopeFlipped ? 180 : 0}deg)`,
            transition: 'transform 750ms cubic-bezier(0.45, 0.05, 0.2, 1)',
          }}
          className="preserve-3d relative h-full w-full"
        >
          {/* ================= ENVELOPE BACK (SEAL & FLAP SIDE) ================= */}
          <div
            className="backface-hidden preserve-3d absolute inset-0"
            style={{
              filter: 'drop-shadow(0 18px 28px rgba(55, 45, 34, 0.22))',
            }}
          >
            {/* 1. Envelope Interior Back Wall (Champagne Satin Lining) */}
            <div
              onClick={isOpen ? onCloseEnvelope : undefined}
              title={isOpen ? 'بستن پاکت' : undefined}
              className={`absolute inset-0 overflow-hidden rounded-[2px] ${
                isOpen ? 'cursor-pointer' : ''
              }`}
              style={{
                backgroundImage: `url(${assets.champagneLining})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              {/* Soft inner depth vignette */}
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(84,71,52,0.18) 0%, rgba(255,250,240,0.06) 45%, rgba(72,60,44,0.28) 100%)',
                }}
              />
            </div>

            {/* 2. Top Triangular Flap (rotates open in 3D around top edge) */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '66%',
                transformOrigin: 'top center',
                transform: `rotateX(${flapIsOpen ? 180 : 0}deg)`,
                transition: 'transform 760ms cubic-bezier(0.4, 0.04, 0.2, 1)',
                zIndex: flapIsOpen ? 5 : 28,
              }}
              className="preserve-3d pointer-events-none"
            >
              {/* Outer face of top flap (marble parchment + wax seal) */}
              <div
                className="backface-hidden absolute inset-0"
                style={{
                  clipPath: 'polygon(0% 0%, 100% 0%, 50% 98%)',
                  backgroundImage: `url(${assets.parchmentMarble})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center top',
                  filter: 'drop-shadow(0 5px 10px rgba(72, 57, 38, 0.22))',
                }}
              >
                {/* Soft bevel crease lighting along the two diagonal edges */}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(255,255,255,0.26) 0%, transparent 45%, rgba(110,90,62,0.16) 100%)',
                  }}
                />
              </div>

              {/* Inner face of top flap (visible once rotated 180deg open — champagne satin lining with marble rim) */}
              <div
                className="backface-hidden absolute inset-0"
                style={{
                  transform: 'rotateX(180deg)',
                  clipPath: 'polygon(0% 0%, 100% 0%, 50% 98%)',
                  backgroundImage: `url(${assets.parchmentMarble})`,
                  backgroundSize: 'cover',
                }}
              >
                {/* Inset champagne satin liner inside the opened triangular flap */}
                <div
                  className="absolute"
                  style={{
                    inset: '8% 8% 12% 8%',
                    clipPath: 'polygon(0% 0%, 100% 0%, 50% 96%)',
                    backgroundImage: `url(${assets.champagneLining})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    boxShadow: 'inset 0 2px 12px rgba(72, 58, 38, 0.22)',
                  }}
                />
              </div>

              {/* Golden Wax Seal attached to the tip of the flap (travels up & peeks behind flap when opened!) */}
              <div
                style={{
                  left: '50%',
                  top: '94%',
                  width: `${Math.round(envelopeWidth * 0.165)}px`,
                  height: `${Math.round(envelopeWidth * 0.165)}px`,
                }}
                className={`absolute ${
                  isClosed ? 'animate-seal-breath' : '-translate-x-1/2 -translate-y-1/2'
                }`}
              >
                <img
                  src={waxSealCutout}
                  alt="مهر موم طلایی با طرح حلقه‌های ازدواج"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain drop-shadow-[0_4px_7px_rgba(68,48,18,0.42)]"
                />
              </div>
            </div>

            {/* 3. Front Folded Pocket Layer (Left, Right, Bottom Flaps — sits ABOVE the card while card is tucked/rising!) */}
            <div
              onClick={isOpen ? onCloseEnvelope : undefined}
              className={`absolute inset-0 overflow-hidden rounded-[2px] ${
                isOpen ? 'cursor-pointer' : 'pointer-events-none'
              }`}
              style={{ zIndex: 20 }}
            >
              {/* Left triangular side fold */}
              <div
                className="absolute inset-0"
                style={{
                  clipPath: 'polygon(0% 0%, 52% 52%, 0% 100%)',
                  backgroundImage: `url(${assets.parchmentMarble})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'left center',
                  filter: 'brightness(0.97)',
                }}
              />
              {/* Right triangular side fold */}
              <div
                className="absolute inset-0"
                style={{
                  clipPath: 'polygon(100% 0%, 100% 100%, 48% 52%)',
                  backgroundImage: `url(${assets.parchmentMarble})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'right center',
                  filter: 'brightness(0.95)',
                }}
              />
              {/* Bottom overlapping triangular fold with subtle top edge crease shadow */}
              <div
                className="absolute inset-0"
                style={{
                  clipPath: 'polygon(0% 100%, 50% 42%, 100% 100%)',
                  backgroundImage: `url(${assets.parchmentMarble})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center bottom',
                  filter: 'drop-shadow(0 -3px 6px rgba(84, 67, 45, 0.2))',
                }}
              >
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(0deg, rgba(112,92,66,0.12) 0%, rgba(255,255,255,0.14) 55%, rgba(255,255,255,0.22) 100%)',
                  }}
                />
              </div>

              {/* Delicate SVG crease hairlines for crisp tactile paper realism */}
              <svg
                aria-hidden="true"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <line
                  x1="0"
                  y1="100"
                  x2="50"
                  y2="42"
                  stroke="rgba(120, 98, 70, 0.28)"
                  strokeWidth="0.35"
                />
                <line
                  x1="100"
                  y1="100"
                  x2="50"
                  y2="42"
                  stroke="rgba(120, 98, 70, 0.28)"
                  strokeWidth="0.35"
                />
              </svg>
            </div>

            {/* Interactive accessible button covering closed envelope */}
            {isClosed && !envelopeFlipped && (
              <button
                type="button"
                onClick={onOpenEnvelope}
                aria-label="باز کردن پاکت کارت دعوت عروسی"
                data-testid="open-envelope-btn"
                className="absolute inset-0 z-30 cursor-pointer rounded-[2px] bg-transparent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a88948]"
              />
            )}
          </div>

          {/* ================= ENVELOPE FRONT (STAMP / ADDRESS SIDE) ================= */}
          <div
            style={{
              transform: 'rotateY(180deg)',
              backgroundImage: `url(${assets.parchmentMarble})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              boxShadow: '0 18px 34px rgba(55, 45, 34, 0.22)',
            }}
            className="backface-hidden absolute inset-0 overflow-hidden rounded-[2px]"
          >
            {/* Subtle embossed corner watermark emblem (top-left) */}
            <div
              aria-hidden="true"
              style={{
                top: '11%',
                left: '7%',
              }}
              className="absolute flex flex-col items-center opacity-35"
            >
              <svg
                width={Math.round(envelopeWidth * 0.085)}
                height={Math.round(envelopeWidth * 0.085)}
                viewBox="0 0 48 48"
                fill="none"
                stroke="#6b5e4f"
                strokeWidth="1.6"
              >
                <rect x="10" y="10" width="28" height="20" rx="2" />
                <path d="M10 12 L24 22 L38 12" />
                <path d="M18 30 L16 39 M30 30 L32 39" strokeLinecap="round" />
              </svg>
            </div>

            {/* Hexagonal Postmark Cancellation Stamp + Wavy Lines (top-right area) */}
            <div
              aria-hidden="true"
              dir="ltr"
              style={{
                top: '11%',
                right: '20%',
              }}
              className="pointer-events-none absolute z-20 flex items-center"
            >
              <svg
                width={Math.round(envelopeWidth * 0.25)}
                height={Math.round(envelopeWidth * 0.13)}
                viewBox="0 0 130 68"
                fill="none"
                className="opacity-70"
              >
                {/* Hexagonal seal */}
                <polygon
                  points="26,8 46,18 46,42 26,52 6,42 6,18"
                  stroke="#4a4640"
                  strokeWidth="1.5"
                />
                <polygon
                  points="26,12 42,20 42,40 26,48 10,40 10,20"
                  stroke="#4a4640"
                  strokeWidth="0.8"
                  strokeDasharray="2 2"
                />
                <rect x="19" y="24" width="14" height="10" rx="1" fill="#2c3e50" />
                <path d="M19 25 L26 30 L33 25" stroke="#fff" strokeWidth="1" />
                {/* Wavy cancellation lines crossing into stamp */}
                <path
                  d="M46 20 Q 64 14, 82 20 T 124 20"
                  stroke="#4a4640"
                  strokeWidth="1.2"
                />
                <path
                  d="M46 27 Q 64 21, 82 27 T 124 27"
                  stroke="#4a4640"
                  strokeWidth="1.2"
                />
                <path
                  d="M46 34 Q 64 28, 82 34 T 124 34"
                  stroke="#4a4640"
                  strokeWidth="1.2"
                />
                <path
                  d="M46 41 Q 64 35, 82 41 T 124 41"
                  stroke="#4a4640"
                  strokeWidth="1.2"
                />
              </svg>
            </div>

            {/* Perforated White Postage Stamp: "she said yes" */}
            <div
              dir="ltr"
              style={{
                top: '8%',
                right: '5.5%',
                width: `${Math.round(envelopeWidth * 0.195)}px`,
                height: `${Math.round(envelopeWidth * 0.24)}px`,
              }}
              className="stamp-perforated absolute z-10 flex flex-col items-center justify-between p-2 text-center"
            >
              <div className="flex flex-1 flex-col items-center justify-center leading-none">
                <span
                  style={{ fontSize: `${Math.round(envelopeWidth * 0.048)}px` }}
                  className="font-script-gold text-[#1f1c18]"
                >
                  {stamp.line1}
                </span>
                <span
                  style={{
                    fontSize: `${Math.round(envelopeWidth * 0.056)}px`,
                    marginTop: '-2px',
                    color: config.theme.stampAccent,
                  }}
                  className="font-script-gold"
                >
                  {stamp.line2}
                </span>
              </div>
              <div className="flex w-full items-center justify-between border-t border-[#e5dfd6] pt-1 text-[7px] text-[#7a7267]">
                <span
                  className="inline-block h-2 w-2.5 rounded-[1px]"
                  style={{ backgroundColor: config.theme.stampAccent }}
                />
                <span className="font-persian text-[7px] font-semibold">{stamp.footer}</span>
              </div>
            </div>

            {/* Clicking address side flips back & opens envelope */}
            {isClosed && envelopeFlipped && (
              <button
                type="button"
                onClick={onOpenEnvelope}
                aria-label="بازگرداندن و باز کردن پاکت دعوت"
                className="absolute inset-0 z-30 cursor-pointer bg-transparent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a88948]"
              />
            )}
          </div>
        </div>
      </div>

      {/* ===================== INVITATION CARD LAYER ===================== */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          marginLeft: `${-Math.round(cardWidth / 2)}px`,
          marginTop: `${-Math.round(cardHeight / 2)}px`,
          transform: cardTransform,
          opacity: cardOpacity,
          zIndex: cardZIndex,
          transition:
            phase === 'card-rising'
              ? 'transform 760ms cubic-bezier(0.22, 0.88, 0.36, 1), opacity 220ms ease'
              : 'transform 880ms cubic-bezier(0.28, 0.82, 0.24, 1), opacity 300ms ease',
          pointerEvents: isOpen ? 'auto' : 'none',
        }}
      >
        <InvitationCard
          config={config}
          width={cardWidth}
          height={cardHeight}
          isFlipped={cardFlipped}
          interactive={isOpen}
          customFonts={customFonts}
          onFlip={onFlipCard}
        />
      </div>

      {/* Subtle tap-to-open cue below closed envelope */}
      {isClosed && (
        <div
          aria-hidden="true"
          style={{
            top: `calc(50% + ${Math.round(envelopeHeight / 2) + 22}px)`,
          }}
          className="animate-finger-hint pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-medium tracking-wide text-[#6b6258]/85 drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]"
        >
          {envelopeFlipped ? 'برای باز کردن روی پاکت کلیک کنید' : 'برای باز کردن پاکت لمس کنید'}
        </div>
      )}
    </div>
  );
}
