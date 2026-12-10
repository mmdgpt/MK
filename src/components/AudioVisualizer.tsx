import { useEffect, useRef } from 'react';
import { AmbientWeddingAudio } from '../utils/ambientAudio';

interface AudioVisualizerProps {
  visible: boolean;
  isPlaying: boolean;
  audioEngine: AmbientWeddingAudio;
}

/**
 * Replicates Digipostal's fluid white translucent organic wave visualizer running
 * across the bottom of the viewport behind the floating control buttons.
 */
export function AudioVisualizer({ visible, isPlaying, audioEngine }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothedRef = useRef<number[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !visible) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const height = 108;
    let width = window.innerWidth;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const sampleCount = Math.max(26, Math.min(48, Math.floor(width / 28)));
    if (smoothedRef.current.length !== sampleCount) {
      smoothedRef.current = new Array(sampleCount).fill(0.24);
    }

    let lastDraw = 0;
    const renderWave = (nowMs: number) => {
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(renderWave);
      }
      if (lastDraw && nowMs - lastDraw < 33) return;
      lastDraw = nowMs;

      const t = nowMs * 0.001;
      ctx.clearRect(0, 0, width, height);

      const raw = isPlaying
        ? audioEngine.getWaveformSamples(sampleCount, t)
        : new Array(sampleCount).fill(0.08);

      const smoothed = smoothedRef.current;
      for (let i = 0; i < sampleCount; i++) {
        const target = isPlaying ? raw[i] : 0.08;
        smoothed[i] += (target - smoothed[i]) * (isPlaying ? 0.22 : 0.12);
      }

      const stepX = width / (sampleCount - 1);
      const maxPeak = height * 0.84;
      const baseLine = height - 6;

      const points = smoothed.map((val, idx) => ({
        x: idx * stepX,
        y: baseLine - val * maxPeak,
      }));

      // Secondary softer background wave for lush layered depth
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(points[0].x, points[0].y + 10);
      for (let i = 0; i < points.length - 1; i++) {
        const curr = points[i];
        const next = points[i + 1];
        const mx = (curr.x + next.x) / 2;
        const my = (curr.y + next.y) / 2 + 8 + Math.sin(t * 1.8 + i) * 5;
        ctx.quadraticCurveTo(curr.x, curr.y + 8, mx, my);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.fill();

      // Primary crisp white ribbon wave matching Digipostal visualizer
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(points[0].x, points[0].y);
      for (let i = 0; i < points.length - 1; i++) {
        const curr = points[i];
        const next = points[i + 1];
        const mx = (curr.x + next.x) / 2;
        const my = (curr.y + next.y) / 2;
        ctx.quadraticCurveTo(curr.x, curr.y, mx, my);
      }
      const last = points[points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.lineTo(width, height);
      ctx.closePath();

      const fillGrad = ctx.createLinearGradient(0, 10, 0, height);
      fillGrad.addColorStop(0, 'rgba(255, 255, 255, 0.38)');
      fillGrad.addColorStop(1, 'rgba(255, 255, 255, 0.16)');
      ctx.fillStyle = fillGrad;
      ctx.fill();

      // Top luminous white spline stroke
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 0; i < points.length - 1; i++) {
        const curr = points[i];
        const next = points[i + 1];
        const mx = (curr.x + next.x) / 2;
        const my = (curr.y + next.y) / 2;
        ctx.quadraticCurveTo(curr.x, curr.y, mx, my);
      }
      ctx.lineTo(last.x, last.y);
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.stroke();
    };

    rafId = window.requestAnimationFrame(renderWave);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [visible, isPlaying, audioEngine]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="audio-visualizer"
      className={`pointer-events-none fixed bottom-0 left-0 right-0 z-20 transition-all duration-700 ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
      }`}
    />
  );
}
