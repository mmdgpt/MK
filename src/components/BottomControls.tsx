import { Maximize2, Minimize2, Pause, Play, RotateCw } from 'lucide-react';

interface BottomControlsProps {
  isOpen: boolean;
  hasMusic: boolean;
  isPlaying: boolean;
  isFullscreen: boolean;
  detailsTitle: string;
  controlsBg: string;
  controlsText: string;
  onTogglePlay: () => void;
  onOpenDetails: () => void;
  onFlip: () => void;
  onToggleFullscreen: () => void;
}

/**
 * Floating bottom action buttons faithfully replicating the Digipostal layout:
 * - Closed state: Single frosted circular flip-envelope button at bottom-right.
 * - Open state: Left cluster (Play/Pause music + pulsing "اطلاعات مراسم"),
 *   Right cluster (Flip card + Fullscreen toggle).
 */
export function BottomControls({
  isOpen,
  hasMusic,
  isPlaying,
  isFullscreen,
  detailsTitle,
  controlsBg,
  controlsText,
  onTogglePlay,
  onOpenDetails,
  onFlip,
  onToggleFullscreen,
}: BottomControlsProps) {
  const buttonStyle = {
    backgroundColor: `${controlsBg}eb`,
    color: controlsText,
  };

  return (
    <div
      dir="ltr"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex items-center justify-between px-4 pb-5 pt-2 sm:px-8 sm:pb-6"
    >
      {/* Left Cluster (Visible after envelope opens) */}
      <div
        className={`flex items-center gap-3 transition-all duration-500 ${
          isOpen
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-4 opacity-0'
        }`}
      >
        {hasMusic && (
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'توقف موسیقی' : 'پخش موسیقی'}
            data-testid="music-toggle-btn"
            style={buttonStyle}
            className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full shadow-[0_6px_18px_rgba(0,0,0,0.14)] backdrop-blur-sm transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a88948]"
          >
            {isPlaying ? (
              <Pause className="h-5 w-5 fill-current stroke-[2.2]" />
            ) : (
              <Play className="h-5 w-5 translate-x-[1px] fill-current stroke-[2.2]" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onOpenDetails}
          data-testid="ceremony-details-btn"
          style={{
            backgroundColor: `${controlsBg}f2`,
            color: controlsText,
          }}
          className="animate-pulse-halo flex h-12 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-6 text-[15px] font-semibold backdrop-blur-sm transition-transform duration-150 hover:scale-[1.03] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a88948]"
        >
          {detailsTitle}
        </button>
      </div>

      {/* Right Cluster */}
      <div className="pointer-events-auto flex items-center gap-3">
        <button
          type="button"
          onClick={onFlip}
          aria-label={isOpen ? 'چرخش کارت دعوت' : 'مشاهده پشت و روی پاکت'}
          data-testid="flip-btn"
          style={{
            backgroundColor: `${controlsBg}d6`,
            color: controlsText,
          }}
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full shadow-[0_6px_18px_rgba(0,0,0,0.12)] backdrop-blur-sm transition-all duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a88948]"
        >
          <RotateCw className="h-5 w-5 stroke-[2]" />
        </button>

        {isOpen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'خروج از تمام صفحه' : 'نمایش تمام صفحه'}
            data-testid="fullscreen-btn"
            style={{
              backgroundColor: `${controlsBg}e0`,
              color: controlsText,
            }}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full shadow-[0_6px_18px_rgba(0,0,0,0.12)] backdrop-blur-sm transition-all duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a88948]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-5 w-5 stroke-[2]" />
            ) : (
              <Maximize2 className="h-5 w-5 stroke-[2]" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
