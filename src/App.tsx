import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioVisualizer } from './components/AudioVisualizer';
import { BottomControls } from './components/BottomControls';
import { CeremonyModal, SavedRsvpEntry } from './components/CeremonyModal';
import { EnvelopePhase, EnvelopeScene } from './components/EnvelopeScene';
import { SparkleOverlay } from './components/SparkleOverlay';
import { WEDDING_CONFIG } from './data/weddingConfig';
import { AmbientWeddingAudio } from './utils/ambientAudio';
import { computeStageDimensions, StageDimensions } from './utils/countdown';

const RSVP_STORAGE_KEY = 'echinacea_wedding_rsvp_entries_v1';

function loadSavedEntries(): SavedRsvpEntry[] {
  try {
    const raw = window.localStorage.getItem(RSVP_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [phase, setPhase] = useState<EnvelopePhase>(autostart ? 'open' : 'closed');
  const [envelopeFlipped, setEnvelopeFlipped] = useState(false);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(autostart);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [savedEntries, setSavedEntries] = useState<SavedRsvpEntry[]>(() => loadSavedEntries());
  const [dimensions, setDimensions] = useState<StageDimensions>(() =>
    computeStageDimensions(
      typeof window !== 'undefined' ? window.innerWidth : 1440,
      typeof window !== 'undefined' ? window.innerHeight : 900
    )
  );

  const audioRef = useRef<AmbientWeddingAudio | null>(null);
  if (!audioRef.current) {
    audioRef.current = new AmbientWeddingAudio();
  }

  const timersRef = useRef<number[]>([]);
  const autoFlipTimerRef = useRef<number | null>(null);
  const userManuallyFlippedRef = useRef(false);

  const clearChoreographyTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const cancelAutoFlip = useCallback(() => {
    if (autoFlipTimerRef.current !== null) {
      window.clearTimeout(autoFlipTimerRef.current);
      autoFlipTimerRef.current = null;
    }
  }, []);

  // Responsive viewport dimensions listener
  useEffect(() => {
    const handleResize = () => {
      setDimensions(computeStageDimensions(window.innerWidth, window.innerHeight));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Fullscreen sync
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  // Cleanup audio and timers on unmount
  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      clearChoreographyTimers();
      cancelAutoFlip();
      audio?.dispose();
    };
  }, [clearChoreographyTimers, cancelAutoFlip]);

  // Trigger auto-flip after 5 seconds (matching postalData.autoFlipTime = 5)
  useEffect(() => {
    if (phase !== 'open' || userManuallyFlippedRef.current || modalOpen) return;

    autoFlipTimerRef.current = window.setTimeout(() => {
      if (!userManuallyFlippedRef.current) {
        setCardFlipped(true);
      }
    }, WEDDING_CONFIG.autoFlipSeconds * 1000);

    return () => cancelAutoFlip();
  }, [phase, modalOpen, cancelAutoFlip]);

  const startOpeningSequence = useCallback(() => {
    clearChoreographyTimers();
    cancelAutoFlip();
    userManuallyFlippedRef.current = false;
    setCardFlipped(false);

    // Begin gentle wedding melody right on user gesture
    audioRef.current?.play().then(() => setIsPlaying(true));

    // Stage 1: Rotate triangular top flap open (0ms)
    setPhase('opening-flap');

    // Stage 2: Card glides up & tilted out of the pocket (620ms)
    const t1 = window.setTimeout(() => {
      setPhase('card-rising');
    }, 620);

    // Stage 3: Card swaps in front & settles center while envelope tilts behind (1320ms)
    const t2 = window.setTimeout(() => {
      setPhase('open');
    }, 1320);

    timersRef.current.push(t1, t2);
  }, [clearChoreographyTimers, cancelAutoFlip]);

  const handleOpenEnvelope = useCallback(() => {
    if (phase !== 'closed') return;
    if (envelopeFlipped) {
      // Flip back to wax-seal side first, then run opening animation
      setEnvelopeFlipped(false);
      const t = window.setTimeout(() => {
        startOpeningSequence();
      }, 650);
      timersRef.current.push(t);
    } else {
      startOpeningSequence();
    }
  }, [phase, envelopeFlipped, startOpeningSequence]);

  const handleCloseEnvelope = useCallback(() => {
    if (phase !== 'open') return;
    clearChoreographyTimers();
    cancelAutoFlip();
    setModalOpen(false);
    setCardFlipped(false);
    audioRef.current?.pause();
    setIsPlaying(false);

    setPhase('card-rising');
    const t1 = window.setTimeout(() => setPhase('opening-flap'), 520);
    const t2 = window.setTimeout(() => setPhase('closed'), 1040);
    timersRef.current.push(t1, t2);
  }, [phase, clearChoreographyTimers, cancelAutoFlip]);

  const handleFlipControl = useCallback(() => {
    if (phase === 'closed') {
      setEnvelopeFlipped((prev) => !prev);
    } else if (phase === 'open') {
      userManuallyFlippedRef.current = true;
      cancelAutoFlip();
      setCardFlipped((prev) => !prev);
    }
  }, [phase, cancelAutoFlip]);

  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true));
    }
  }, [isPlaying]);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fallback toggle in embedded iframes where fullscreen API may be restricted
      setIsFullscreen((prev) => !prev);
    }
  }, []);

  const handleSaveRsvp = useCallback((entry: SavedRsvpEntry) => {
    setSavedEntries((prev) => {
      const next = [entry, ...prev];
      try {
        window.localStorage.setItem(RSVP_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const isOpen = phase === 'open';

  return (
    <main
      dir="rtl"
      data-testid="wedding-stage"
      data-state={phase}
      className="relative h-full w-full overflow-hidden bg-[#dedddc]"
    >
      {/* Full-viewport Bridal White Floral Lace Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url(${WEDDING_CONFIG.assets.bridalLaceBg})`,
          filter: 'brightness(1.03) contrast(0.95)',
        }}
      />
      {/* Soft misty ivory radial veil ensuring card & wax seal contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.22) 0%, rgba(222,221,220,0.34) 100%)',
        }}
      />

      {/* Interactive 3D Envelope & Double-Sided Botanical Card */}
      <div className="relative z-10 h-full w-full">
        <EnvelopeScene
          dimensions={dimensions}
          phase={phase}
          envelopeFlipped={envelopeFlipped}
          cardFlipped={cardFlipped}
          onOpenEnvelope={handleOpenEnvelope}
          onCloseEnvelope={handleCloseEnvelope}
          onFlipCard={handleFlipControl}
        />
      </div>

      {/* Effect 16: Luminous Floating Bokeh & Sparkle Drift */}
      <SparkleOverlay active={isOpen && !modalOpen} />

      {/* Organic White Sound-Wave Bottom Audio Visualizer */}
      <AudioVisualizer
        visible={isOpen && !modalOpen}
        isPlaying={isPlaying}
        audioEngine={audioRef.current}
      />

      {/* Floating Bottom Action Controls */}
      <BottomControls
        isOpen={isOpen}
        isPlaying={isPlaying}
        isFullscreen={isFullscreen}
        detailsTitle={WEDDING_CONFIG.detailsModal.title}
        onTogglePlay={handleTogglePlay}
        onOpenDetails={() => {
          cancelAutoFlip();
          setModalOpen(true);
        }}
        onFlip={handleFlipControl}
        onToggleFullscreen={handleToggleFullscreen}
      />

      {/* Ceremony Details, Countdown, Map & RSVP Modal */}
      <CeremonyModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        savedEntries={savedEntries}
        onSaveEntry={handleSaveRsvp}
      />
    </main>
  );
}
