import {useEffect, useRef} from 'react';
import {getLiveThemeRgb} from '../data/siteContent';

interface ParticleTitleProps {
  text?: string;
  lines?: string[];
  fontSize?: number;
  maxWidth?: number;
}

interface DotParticle {
  ox: number;
  oy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  isAccent: boolean;
  dotAlpha: number;
}

export function ParticleTitle({
  text,
  lines,
  fontSize = 44,
  maxWidth = 520,
}: ParticleTitleProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lineKey = (lines && lines.length > 0 ? lines : [text || '']).join('\n');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const displayLines = lineKey.split('\n').map((l) => l.toUpperCase());
    const lineHeight = Math.round(fontSize * 1.14);
    const height = Math.max(66, displayLines.length * lineHeight + 14);
    const width = maxWidth;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let dots: DotParticle[] = [];
    let pointerX = -9999;
    let pointerY = -9999;
    let hovering = false;
    let rafId = 0;
    let running = false;

    const drawFrame = () => {
      const {accentRgb} = getLiveThemeRgb();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Subtle dark translucent banner wash behind glyphs matching reference recording
      const grad = ctx.createLinearGradient(0, 0, width, 0);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.045)');
      grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.015)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 4, width, height - 8);

      // Subtle cursor ring halo when hovering
      if (hovering && !reducedMotion) {
        ctx.beginPath();
        ctx.arc(pointerX, pointerY, 26, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${accentRgb}, 0.25)`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      let activeDisplacement = hovering;
      const repelRadius = 56;

      for (let i = 0; i < dots.length; i++) {
        const p = dots[i];
        if (!reducedMotion) {
          if (hovering) {
            const dx = p.x - pointerX;
            const dy = p.y - pointerY;
            const distSq = dx * dx + dy * dy;
            if (distSq < repelRadius * repelRadius && distSq > 0.1) {
              const dist = Math.sqrt(distSq);
              const force = ((repelRadius - dist) / repelRadius) * 4.2;
              p.vx += (dx / dist) * force;
              p.vy += (dy / dist) * force;
            }
          }

          // Spring back to origin
          p.vx += (p.ox - p.x) * 0.14;
          p.vy += (p.oy - p.y) * 0.14;
          p.vx *= 0.78;
          p.vy *= 0.78;
          p.x += p.vx;
          p.y += p.vy;

          if (
            Math.abs(p.ox - p.x) > 0.15 ||
            Math.abs(p.oy - p.y) > 0.15 ||
            Math.abs(p.vx) > 0.1 ||
            Math.abs(p.vy) > 0.1
          ) {
            activeDisplacement = true;
          }
        }

        ctx.fillStyle = p.isAccent
          ? `rgba(${accentRgb}, ${p.dotAlpha})`
          : `rgba(245, 242, 234, ${p.dotAlpha})`;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }

      if (activeDisplacement && !reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        running = false;
      }
    };

    const startLoop = () => {
      if (!running) {
        running = true;
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const buildParticles = () => {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = '100%';
      canvas.style.maxWidth = `${width}px`;
      canvas.style.height = 'auto';
      canvas.style.aspectRatio = `${width} / ${height}`;

      const offscreen = document.createElement('canvas');
      offscreen.width = width;
      offscreen.height = height;
      const offCtx = offscreen.getContext('2d');
      if (!offCtx) return;

      offCtx.clearRect(0, 0, width, height);
      offCtx.fillStyle = '#FFFFFF';
      offCtx.font = `800 ${fontSize}px "Outfit", sans-serif`;
      offCtx.textBaseline = 'middle';

      displayLines.forEach((line, index) => {
        const y = 7 + lineHeight * (index + 0.52);
        offCtx.fillText(line, 4, y);
      });

      const imageData = offCtx.getImageData(0, 0, width, height).data;

      let seed = 1337;
      const nextRand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      dots = [];
      for (let y = 0; y < height; y += 2) {
        for (let x = 0; x < width; x += 2) {
          const alpha = imageData[(y * width + x) * 4 + 3];
          if (alpha > 110 && nextRand() > 0.25) {
            const ox = x + (nextRand() - 0.5) * 1.4;
            const oy = y + (nextRand() - 0.5) * 1.4;
            const isAccent = nextRand() < 0.16;
            const dotAlpha = 0.55 + nextRand() * 0.45;
            dots.push({
              ox,
              oy,
              x: ox,
              y: oy,
              vx: 0,
              vy: 0,
              size: 1.4,
              isAccent,
              dotAlpha,
            });
          }
        }
      }

      drawFrame();
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointerX = ((e.clientX - rect.left) / rect.width) * width;
      pointerY = ((e.clientY - rect.top) / rect.height) * height;
      hovering = true;
      startLoop();
    };

    const handlePointerLeave = () => {
      hovering = false;
      pointerX = -9999;
      pointerY = -9999;
      startLoop();
    };

    const handleThemeChange = () => {
      drawFrame();
    };

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(buildParticles);
    } else {
      buildParticles();
    }

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener('site-theme-change', handleThemeChange);

    return () => {
      window.cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('site-theme-change', handleThemeChange);
    };
  }, [lineKey, fontSize, maxWidth]);

  return (
    <div aria-hidden="true" className="mb-2">
      <canvas ref={canvasRef} className="block cursor-crosshair" />
    </div>
  );
}
