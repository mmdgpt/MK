import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { AudioVisualizer } from './components/AudioVisualizer';
import { BottomControls } from './components/BottomControls';
import { CeremonyModal, SavedRsvpEntry } from './components/CeremonyModal';
import { EnvelopePhase, EnvelopeScene } from './components/EnvelopeScene';
import { SparkleOverlay } from './components/SparkleOverlay';
import {
  DEFAULT_CONFIG_SYNCED_AT_MS,
  WEDDING_CONFIG,
  WeddingEventConfig,
} from './data/weddingConfig';
import { submitGuestRsvp, subscribeInvitationConfig } from './lib/invitationStore';
import { InvitationMediaBundle, subscribeInvitationMedia } from './lib/mediaStore';
import { isAdminAccessLocation } from './utils/adminRouting';
import { AmbientWeddingAudio } from './utils/ambientAudio';
import { computeStageDimensions, StageDimensions } from './utils/countdown';
import { mergeInvitationWithDefaults } from './utils/invitationSanitizer';

const RSVP_STORAGE_KEY = 'echinacea_wedding_rsvp_entries_v1';
const CONFIG_CACHE_KEY = 'echinacea_wedding_config_cache_v2';

function loadCachedConfig(): WeddingEventConfig {
  try {
    const raw = window.localStorage.getItem(CONFIG_CACHE_KEY);
    if (!raw) return structuredClone(WEDDING_CONFIG);
    const parsed = JSON.parse(raw) as { cachedAt?: number; config?: Record<string, unknown> };
    if (
      !parsed?.config ||
      typeof parsed.cachedAt !== 'number' ||
      parsed.cachedAt < DEFAULT_CONFIG_SYNCED_AT_MS
    ) {
      return structuredClone(WEDDING_CONFIG);
    }
    return mergeInvitationWithDefaults({
      ...parsed.config,
      persianFront: parsed.config.persianFront ?? parsed.config.persianBack,
      englishBack: parsed.config.englishBack ?? parsed.config.englishFront,
    });
  } catch {
    return structuredClone(WEDDING_CONFIG);
  }
}

function PublicInvitationView() {
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [config, setConfig] = useState<WeddingEventConfig>(() => loadCachedConfig());
  const [media, setMedia] = useState<InvitationMediaBundle>({
    music: { mode: 'default', url: null, name: 'بدون موزیک', mimeType: '' },
    fonts: [],
  });
  const [phase, setPhase] = useState<EnvelopePhase>(autostart ? 'open' : 'closed');
  const [envelopeFlipped, setEnvelopeFlipped] = useState(false);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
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
  const userPausedMusicRef = useRef(false);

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

  // Live Firestore invitation configuration subscription (+ localStorage cache for zero flash)
  useEffect(() => {
    return subscribeInvitationConfig((nextConfig, hasRemoteDoc) => {
      setConfig(nextConfig);
      if (hasRemoteDoc) {
        try {
          window.localStorage.setItem(
            CONFIG_CACHE_KEY,
            JSON.stringify({ cachedAt: Date.now(), config: nextConfig })
          );
        } catch {
          // Ignore storage quota errors
        }
      }
    });
  }, []);

  // Live Firestore custom media subscription (background music + uploaded fonts)
  useEffect(() => {
    return subscribeInvitationMedia((nextMedia) => {
      setMedia(nextMedia);
    });
  }, []);

  const hasMusic = Boolean(media.music.url);

  // Sync linked background music track to audio engine (never plays default melody)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.setCustomAudioSource(media.music.url);
    if (!media.music.url) {
      setIsPlaying(false);
      return;
    }
    if (phase !== 'closed' && !userPausedMusicRef.current && !audio.isPlaying()) {
      void audio.play().then((started) => setIsPlaying(started));
    }
  }, [media.music.url, phase]);

  // Sync browser document title with live invitation title
  useEffect(() => {
    if (config.title) {
      document.title = config.title;
    }
  }, [config.title]);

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

  // Trigger auto-flip after configured seconds (0 disables auto-flip)
  useEffect(() => {
    if (
      phase !== 'open' ||
      userManuallyFlippedRef.current ||
      modalOpen ||
      config.autoFlipSeconds <= 0
    ) {
      return;
    }

    autoFlipTimerRef.current = window.setTimeout(() => {
      if (!userManuallyFlippedRef.current) {
        setCardFlipped(true);
      }
    }, config.autoFlipSeconds * 1000);

    return () => cancelAutoFlip();
  }, [phase, modalOpen, config.autoFlipSeconds, cancelAutoFlip]);

  const startOpeningSequence = useCallback(() => {
    clearChoreographyTimers();
    cancelAutoFlip();
    userManuallyFlippedRef.current = false;
    userPausedMusicRef.current = false;
    setCardFlipped(false);

    void audioRef.current?.play().then((started) => setIsPlaying(started));

    setPhase('opening-flap');

    const t1 = window.setTimeout(() => {
      setPhase('card-rising');
    }, 620);

    const t2 = window.setTimeout(() => {
      setPhase('open');
    }, 1320);

    timersRef.current.push(t1, t2);
  }, [clearChoreographyTimers, cancelAutoFlip]);

  const handleOpenEnvelope = useCallback(() => {
    if (phase !== 'closed') return;
    if (envelopeFlipped) {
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
    if (!audio || !hasMusic) return;
    if (isPlaying) {
      userPausedMusicRef.current = true;
      audio.pause();
      setIsPlaying(false);
    } else {
      userPausedMusicRef.current = false;
      void audio.play().then((started) => setIsPlaying(started));
    }
  }, [isPlaying, hasMusic]);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  }, []);

  const handleSaveRsvp = useCallback(async (entry: SavedRsvpEntry) => {
    let persistedId = entry.id;
    try {
      persistedId = await submitGuestRsvp({
        guestName: entry.guestName,
        attendance: entry.attendance,
        memorialMessage: entry.memorialMessage,
        submittedTimeLabel: entry.submittedAt,
      });
    } catch {
      // Allow graceful submission feedback even if offline
    }

    const storedEntry: SavedRsvpEntry = { ...entry, id: persistedId };
    try {
      const raw = window.localStorage.getItem(RSVP_STORAGE_KEY);
      const prev: SavedRsvpEntry[] = raw ? JSON.parse(raw) : [];
      const next = [storedEntry, ...(Array.isArray(prev) ? prev : [])];
      window.localStorage.setItem(RSVP_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const isOpen = phase === 'open';

  return (
    <main
      dir="rtl"
      data-testid="wedding-stage"
      data-state={phase}
      style={{ backgroundColor: config.theme.stageBg }}
      className="relative h-full w-full overflow-hidden"
    >
      {/* Full-viewport Bridal White Floral Lace Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url(${config.assets.bridalLaceBg})`,
          filter: 'brightness(1.03) contrast(0.95)',
        }}
      />
      {/* Soft misty veil tinted by stageBg ensuring card & wax seal contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${config.theme.stageBg}2e 0%, ${config.theme.stageBg}66 100%)`,
        }}
      />

      {/* Interactive 3D Envelope & Double-Sided Botanical Card */}
      <div className="relative z-10 h-full w-full">
        <EnvelopeScene
          config={config}
          dimensions={dimensions}
          phase={phase}
          envelopeFlipped={envelopeFlipped}
          cardFlipped={cardFlipped}
          customFonts={media.fonts}
          onOpenEnvelope={handleOpenEnvelope}
          onCloseEnvelope={handleCloseEnvelope}
          onFlipCard={handleFlipControl}
        />
      </div>

      {/* Effect 16: Luminous Floating Bokeh & Sparkle Drift */}
      <SparkleOverlay active={isOpen && !modalOpen} />

      {/* Organic White Sound-Wave Bottom Audio Visualizer (only when linked music exists) */}
      <AudioVisualizer
        visible={isOpen && !modalOpen && hasMusic}
        isPlaying={isPlaying}
        audioEngine={audioRef.current}
      />

      {/* Floating Bottom Action Controls (zero admin entry points on public page) */}
      <BottomControls
        isOpen={isOpen}
        hasMusic={hasMusic}
        isPlaying={isPlaying}
        isFullscreen={isFullscreen}
        detailsTitle={config.detailsModal.title}
        controlsBg={config.theme.controlsBg}
        controlsText={config.theme.controlsText}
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
        config={config}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaveEntry={handleSaveRsvp}
      />
    </main>
  );
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState(() =>
    typeof window !== 'undefined' ? isAdminAccessLocation(window.location) : false
  );

  useEffect(() => {
    const syncRoute = () => {
      setIsAdminRoute(isAdminAccessLocation(window.location));
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  if (isAdminRoute) {
    return <AdminPanel />;
  }

  return <PublicInvitationView />;
}
