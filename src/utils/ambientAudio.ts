/**
 * Plays ONLY an admin-linked custom background wedding track (MP3/OGG/WAV/M4A via direct URL).
 * No built-in default synthesized melody is played when no music link is configured.
 * Exposes live analyser frequency bins (when same-origin/CORS-allowed) or gentle motion
 * samples for the organic bottom waveform visualizer while the linked track is playing.
 */
export class AmbientWeddingAudio {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private playing = false;
  private freqBuffer: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));

  // Linked HTMLAudioElement track support
  private customAudioUrl: string | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private mediaSourceNode: MediaElementAudioSourceNode | null = null;
  private mediaSourceConnected = false;

  private ensureAnalyserContext(): boolean {
    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.analyser.connect(this.ctx.destination);
    }
    return true;
  }

  private canAttachAnalyser(url: string): boolean {
    if (url.startsWith('blob:') || url.startsWith('data:') || url.startsWith('/')) {
      return true;
    }
    try {
      const parsed = new URL(url, window.location.origin);
      return parsed.origin === window.location.origin;
    } catch {
      return false;
    }
  }

  private cleanupCustomAudioElement(): void {
    if (this.mediaSourceNode) {
      try {
        this.mediaSourceNode.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
      this.mediaSourceNode = null;
    }
    this.mediaSourceConnected = false;

    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.removeAttribute('src');
        this.audioEl.load();
      } catch {
        // Ignore teardown errors
      }
      this.audioEl = null;
    }
  }

  public hasAudioSource(): boolean {
    return Boolean(this.customAudioUrl && this.audioEl);
  }

  /**
   * Sets or clears the linked external audio URL. When `null`, playback stays silent.
   */
  public setCustomAudioSource(url: string | null): void {
    const normalized = url && url.trim() ? url.trim() : null;
    if (normalized === this.customAudioUrl) return;

    const wasPlaying = this.playing;
    this.cleanupCustomAudioElement();

    this.customAudioUrl = normalized;
    this.playing = false;

    if (normalized && typeof window !== 'undefined' && typeof Audio !== 'undefined') {
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0.72;
      el.src = normalized;
      this.audioEl = el;
    }

    if (wasPlaying && this.hasAudioSource()) {
      void this.play();
    }
  }

  public async play(): Promise<boolean> {
    if (!this.customAudioUrl || !this.audioEl) {
      this.playing = false;
      return false;
    }

    if (
      this.canAttachAnalyser(this.customAudioUrl) &&
      !this.mediaSourceConnected &&
      this.ensureAnalyserContext() &&
      this.ctx &&
      this.analyser
    ) {
      try {
        this.mediaSourceNode = this.ctx.createMediaElementSource(this.audioEl);
        this.mediaSourceNode.connect(this.analyser);
        this.mediaSourceConnected = true;
      } catch {
        // Proceed with direct HTMLAudioElement playback if analyser hook fails
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Ignore resume errors
      }
    }

    try {
      await this.audioEl.play();
      this.playing = true;
      return true;
    } catch {
      this.playing = false;
      return false;
    }
  }

  public pause(): void {
    this.playing = false;
    if (this.audioEl) {
      try {
        this.audioEl.pause();
      } catch {
        // Ignore pause errors
      }
    }
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public getWaveformSamples(count: number, timeSec: number): number[] {
    const out: number[] = new Array(count);
    let hasLiveSignal = false;

    if (this.analyser && this.playing) {
      this.analyser.getByteFrequencyData(this.freqBuffer);
      for (let i = 0; i < Math.min(16, this.freqBuffer.length); i++) {
        if (this.freqBuffer[i] > 4) {
          hasLiveSignal = true;
          break;
        }
      }
    }

    for (let i = 0; i < count; i++) {
      const ratio = i / Math.max(1, count - 1);
      const organic =
        0.34 +
        0.26 * Math.sin(timeSec * 2.4 + i * 0.72) +
        0.21 * Math.cos(timeSec * 3.8 - i * 1.15) +
        0.16 * Math.sin(timeSec * 1.5 + i * 1.75);

      if (hasLiveSignal && this.analyser) {
        const binIdx = Math.min(
          this.freqBuffer.length - 1,
          Math.floor(Math.abs(ratio - 0.5) * 2 * (this.freqBuffer.length * 0.55))
        );
        const energy = this.freqBuffer[binIdx] / 255;
        out[i] = Math.min(1, Math.max(0.1, organic * 0.58 + energy * 0.85));
      } else {
        out[i] = Math.min(1, Math.max(0.1, organic));
      }
    }
    return out;
  }

  public dispose(): void {
    this.pause();
    this.cleanupCustomAudioElement();
    this.customAudioUrl = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.analyser = null;
    }
  }
}
