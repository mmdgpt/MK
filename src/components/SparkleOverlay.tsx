import { useEffect, useRef } from 'react';

interface SparkleOverlayProps {
  active: boolean;
}

interface BokehParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  speed: number;
  warm: boolean;
  isStar: boolean;
}

/**
 * Replicates Digipostal's effect_16 floating golden-pearl bokeh & subtle sparkle drift.
 * Renders smoothly on a lightweight 2D canvas using compositor opacity fade-in.
 */
export function SparkleOverlay({ active }: SparkleOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = Math.min(54, Math.max(28, Math.round((width * height) / 24000)));
    const particles: BokehParticle[] = Array.from({ length: count }, (_, idx) => {
      const large = idx % 6 === 0;
      const isStar = idx % 3 !== 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: -(0.18 + Math.random() * 0.34),
        vy: -(0.34 + Math.random() * 0.62),
        radius: large ? 20 + Math.random() * 32 : isStar ? 2.2 + Math.random() * 3.8 : 6 + Math.random() * 11,
        alpha: large ? 0.24 + Math.random() * 0.2 : 0.58 + Math.random() * 0.4,
        phase: Math.random() * Math.PI * 2,
        speed: 0.9 + Math.random() * 1.8,
        warm: idx % 2 === 0,
        isStar,
      };
    });

    let lastDraw = 0;
    const drawFrame = (nowMs: number) => {
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
      if (lastDraw && nowMs - lastDraw < 33) return;
      lastDraw = nowMs;

      const t = nowMs * 0.001;
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        if (!prefersReduced) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -60) p.x = width + 50;
          if (p.y < -60) p.y = height + 50;
        }

        const twinkle = 0.58 + 0.42 * Math.sin(t * p.speed + p.phase);
        const currentAlpha = p.alpha * twinkle;

        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius);
        if (p.warm) {
          grad.addColorStop(0, `rgba(255, 250, 228, ${currentAlpha})`);
          grad.addColorStop(0.38, `rgba(248, 226, 168, ${currentAlpha * 0.65})`);
          grad.addColorStop(1, 'rgba(248, 226, 168, 0)');
        } else {
          grad.addColorStop(0, `rgba(255, 255, 255, ${currentAlpha})`);
          grad.addColorStop(0.4, `rgba(255, 252, 244, ${currentAlpha * 0.52})`);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();

        if (p.isStar && p.radius < 6.5) {
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, currentAlpha * 1.15)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(1.1, p.radius * 0.36), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="sparkle-overlay"
      className={`pointer-events-none fixed inset-0 z-30 transition-opacity duration-1000 ${
        active ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
}
