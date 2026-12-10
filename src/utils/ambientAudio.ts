/**
 * Plays either an admin-uploaded/linked custom background wedding track (MP3/OGG/WAV/M4A)
 * or falls back seamlessly to a warm synthesized romantic piano/harp melody via Web Audio API.
 * Exposes live analyser frequency bins for the organic bottom waveform visualizer.
 */
export class AmbientWeddingAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private timerId: number | null = null;
  private step = 0;
  private playing = false;
  private freqBuffer: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));

  // Custom HTMLAudioElement track support
  private customAudioUrl: string | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private mediaSourceNode: MediaElementAudioSourceNode | null = null;
  private mediaSourceConnected = false;

  // Romantic F major / D minor arpeggio sequence (Hz)
  private readonly sequence: Array<{ freq: number; bass?: number; dur: number }> = [
    { freq: 349.23, bass: 174.61, dur: 1.6 }, // F4 + F3
    { freq: 440.0, dur: 1.2 }, // A4
    { freq: 523.25, dur: 1.4 }, // C5
    { freq: 587.33, dur: 1.6 }, // D5
    { freq: 523.25, bass: 130.81, dur: 1.6 }, // C5 + C3
    { freq: 440.0, dur: 1.2 }, // A4
    { freq: 392.0, dur: 1.4 }, // G4
    { freq: 440.0, dur: 1.5 }, // A4
    { freq: 466.16, bass: 116.54, dur: 1.7 }, // Bb4 + Bb2
    { freq: 523.25, dur: 1.2 }, // C5
    { freq: 587.33, dur: 1.4 }, // D5
    { freq: 698.46, dur: 1.8 }, // F5
    { freq: 659.25, bass: 146.83, dur: 1.7 }, // E5 + D3
    { freq: 587.33, dur: 1.2 }, // D5
    { freq: 523.25, dur: 1.5 }, // C5
    { freq: 440.0, dur: 1.8 }, // A4
  ];

  private ensureContext(): boolean {
    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.22;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.masterGain.connect(this.analyser);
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

  /**
   * Switches between a custom audio URL (blob: or https://) and the default built-in melody (`null`).
   */
  public setCustomAudioSource(url: string | null): void {
    const normalized = url && url.trim() ? url.trim() : null;
    if (normalized === this.customAudioUrl) return;

    const wasPlaying = this.playing;

    // Stop active playback cleanly before swapping
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
    }
    this.cleanupCustomAudioElement();

    this.customAudioUrl = normalized;
    this.playing = false;

    if (normalized && typeof window !== 'undefined') {
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0.72;
      el.src = normalized;
      this.audioEl = el;
    }

    if (wasPlaying) {
      void this.play();
    }
  }

  private playNote(freq: number, duration: number, volume: number) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Soft electric-piano / harp layered triangle + sine oscillators
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.value = 0.16;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  private scheduleTick = () => {
    if (!this.playing || this.customAudioUrl) return;
    const item = this.sequence[this.step % this.sequence.length];
    this.step++;

    this.playNote(item.freq, item.dur, 0.32);
    if (item.bass) {
      this.playNote(item.bass, item.dur * 1.4, 0.24);
    }

    this.timerId = window.setTimeout(this.scheduleTick, 560);
  };

  public async play(): Promise<boolean> {
    // 1. Custom uploaded / linked audio track
    if (this.customAudioUrl && this.audioEl) {
      if (
        this.canAttachAnalyser(this.customAudioUrl) &&
        !this.mediaSourceConnected &&
        this.ensureContext() &&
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

      this.playing = true;
      try {
        await this.audioEl.play();
      } catch {
        // Browser may block autoplay before gesture; keep visual playback state clean
      }
      return true;
    }

    // 2. Default synthesized romantic wedding melody
    if (!this.ensureContext() || !this.ctx || !this.masterGain) {
      this.playing = true;
      return true;
    }

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Browser may block autoplay before gesture; keep visual playback state clean
      }
    }

    if (this.playing) return true;
    this.playing = true;
    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.linearRampToValueAtTime(0.24, this.ctx.currentTime + 0.4);
    this.scheduleTick();
    return true;
  }

  public pause(): void {
    this.playing = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.audioEl) {
      try {
        this.audioEl.pause();
      } catch {
        // Ignore pause errors
      }
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, this.ctx.currentTime + 0.25);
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
      // Expressive organic multi-peak wave matching Digipostal's fluid silk audio ribbon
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
      this.masterGain = null;
      this.analyser = null;
    }
  }
}
