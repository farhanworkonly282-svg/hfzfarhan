import {useEffect, useRef} from 'react';
import {getLiveThemeId, getLiveThemeRgb} from '../data/siteContent';
import {useLanguage} from '../i18n/LanguageContext';

interface FieldParticle {
  ox: number;
  oy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  isAccent: boolean;
  phase: number;
}

interface RippleWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  strength: number;
}

export function ParticleBandSection() {
  const {t} = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = container.clientWidth || 1000;
    let height = container.clientHeight || 216;
    let particles: FieldParticle[] = [];
    const ripples: RippleWave[] = [];
    let pointerX = -9999;
    let pointerY = -9999;
    let hovering = false;
    let rafId = 0;

    const initParticles = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = container.clientWidth || 1000;
      height = container.clientHeight || 216;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.min(340, Math.max(160, Math.floor(width / 3.4)));
      particles = Array.from({length: count}, (_, i) => {
        const bandSpread = (Math.random() - 0.5) * (height * 0.68) + (Math.random() - 0.5) * 28;
        const ox = Math.random() * width;
        const oy = height * 0.48 + bandSpread;
        return {
          ox,
          oy,
          x: ox,
          y: oy,
          vx: 0,
          vy: 0,
          size: Math.random() < 0.2 ? 2.1 : 1.35,
          alpha: 0.25 + Math.random() * 0.6,
          isAccent: i % 5 === 0,
          phase: Math.random() * Math.PI * 2,
        };
      });
    };

    const draw = (time: number) => {
      const themeId = getLiveThemeId();
      const {accentRgb, accentLightRgb} = getLiveThemeRgb();
      ctx.clearRect(0, 0, width, height);

      // Theme-specific interactive background ribbon inside the band
      if (!reducedMotion && themeId === 'emerald-obsidian') {
        for (let wave = 0; wave < 2; wave++) {
          ctx.beginPath();
          for (let x = 0; x <= width; x += 18) {
            const y =
              height * (0.42 + wave * 0.14) +
              Math.sin(x * 0.01 + time * 0.0018 + wave * 1.4) * 18;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = `rgba(${accentRgb}, ${wave === 0 ? 0.16 : 0.09})`;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      } else if (!reducedMotion && themeId === 'silver-black') {
        // Horizontal platinum scan beam & vertical tick bars
        const scanX = ((time * 0.14) % (width + 180)) - 90;
        const beam = ctx.createLinearGradient(scanX - 90, 0, scanX + 90, 0);
        beam.addColorStop(0, `rgba(${accentRgb}, 0)`);
        beam.addColorStop(0.5, `rgba(${accentLightRgb}, 0.08)`);
        beam.addColorStop(1, `rgba(${accentRgb}, 0)`);
        ctx.fillStyle = beam;
        ctx.fillRect(scanX - 90, 0, 180, height);
      } else if (!reducedMotion && themeId === 'bronze-obsidian') {
        // Warm sweeping bronze astrolabe arc
        ctx.beginPath();
        ctx.ellipse(
          width * 0.5,
          height * 0.5,
          width * 0.44,
          height * 0.38,
          0,
          time * 0.0005,
          time * 0.0005 + Math.PI * 1.35,
        );
        ctx.strokeStyle = `rgba(${accentRgb}, 0.13)`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Pointer mist aura inside band
      if (hovering && !reducedMotion) {
        const aura = ctx.createRadialGradient(pointerX, pointerY, 0, pointerX, pointerY, 96);
        aura.addColorStop(0, `rgba(${accentRgb}, 0.14)`);
        aura.addColorStop(0.6, `rgba(${accentRgb}, 0.04)`);
        aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(pointerX, pointerY, 96, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let r = ripples.length - 1; r >= 0; r--) {
        ripples[r].radius += 6.5;
        ripples[r].strength *= 0.96;
        if (ripples[r].radius > ripples[r].maxRadius || ripples[r].strength < 0.04) {
          ripples.splice(r, 1);
        }
      }

      const nearPointer: FieldParticle[] = [];

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const driftX =
          reducedMotion || themeId !== 'bronze-obsidian'
            ? 0
            : Math.cos(time * 0.001 + p.phase) * 5;
        const driftY = reducedMotion
          ? 0
          : themeId === 'emerald-obsidian'
            ? Math.sin(time * 0.002 + p.phase + p.ox * 0.01) * 7
            : themeId === 'silver-black'
              ? Math.sin(time * 0.0016 + p.phase) * 2.5
              : Math.sin(time * 0.0012 + p.phase) * 4;
        const targetX = p.ox + driftX;
        const targetY = p.oy + driftY;

        if (!reducedMotion) {
          if (hovering) {
            const dx = p.x - pointerX;
            const dy = p.y - pointerY;
            const dSq = dx * dx + dy * dy;
            if (dSq < 8100 && dSq > 0.5) {
              const d = Math.sqrt(dSq);
              const f = ((90 - d) / 90) * 1.65;
              p.vx += (dx / d) * f;
              p.vy += (dy / d) * f;
              if (nearPointer.length < 36) {
                nearPointer.push(p);
              }
            }
          }

          for (let r = 0; r < ripples.length; r++) {
            const rp = ripples[r];
            const dx = p.x - rp.x;
            const dy = p.y - rp.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            const ringDist = Math.abs(dist - rp.radius);
            if (ringDist < 32) {
              const waveForce = ((32 - ringDist) / 32) * 3.8 * rp.strength;
              p.vx += (dx / dist) * waveForce;
              p.vy += (dy / dist) * waveForce;
            }
          }

          p.vx += (targetX - p.x) * 0.06;
          p.vy += (targetY - p.y) * 0.06;
          p.vx *= 0.86;
          p.vy *= 0.86;
          p.x += p.vx;
          p.y += p.vy;
        }

        ctx.fillStyle = p.isAccent
          ? `rgba(${accentRgb}, ${p.alpha})`
          : `rgba(245, 242, 234, ${p.alpha})`;
        if (themeId === 'silver-black') {
          ctx.fillRect(p.x, p.y, p.size * 1.15, p.size * 1.15);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.68, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (hovering && !reducedMotion && nearPointer.length > 1) {
        ctx.lineWidth = 0.65;
        for (let a = 0; a < nearPointer.length; a++) {
          for (let b = a + 1; b < nearPointer.length; b++) {
            const d = Math.hypot(
              nearPointer[a].x - nearPointer[b].x,
              nearPointer[a].y - nearPointer[b].y,
            );
            if (d < 46) {
              ctx.strokeStyle = `rgba(${accentRgb}, ${(1 - d / 46) * 0.28})`;
              ctx.beginPath();
              if (themeId === 'silver-black') {
                ctx.moveTo(nearPointer[a].x, nearPointer[a].y);
                ctx.lineTo(nearPointer[b].x, nearPointer[a].y);
                ctx.lineTo(nearPointer[b].x, nearPointer[b].y);
              } else {
                ctx.moveTo(nearPointer[a].x, nearPointer[a].y);
                ctx.lineTo(nearPointer[b].x, nearPointer[b].y);
              }
              ctx.stroke();
            }
          }
        }
      }

      for (let r = 0; r < ripples.length; r++) {
        const rp = ripples[r];
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${accentRgb}, ${rp.strength * 0.35})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    initParticles();
    rafId = window.requestAnimationFrame(draw);

    const handleMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerX = e.clientX - rect.left;
      pointerY = e.clientY - rect.top;
      hovering = true;
    };

    const handleLeave = () => {
      hovering = false;
    };

    const handleClick = (e: MouseEvent) => {
      if (reducedMotion) return;
      const rect = canvas.getBoundingClientRect();
      ripples.push({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        radius: 6,
        maxRadius: 260,
        strength: 1,
      });
    };

    const handleResize = () => {
      initParticles();
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            initParticles();
          })
        : null;
    resizeObserver?.observe(container);

    canvas.addEventListener('pointermove', handleMove);
    canvas.addEventListener('pointerleave', handleLeave);
    canvas.addEventListener('click', handleClick);
    window.addEventListener('resize', handleResize);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      canvas.removeEventListener('pointermove', handleMove);
      canvas.removeEventListener('pointerleave', handleLeave);
      canvas.removeEventListener('click', handleClick);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <section aria-label="Interactive Motif and Disciplines" className="relative pb-6">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 pt-6 pb-8">
        <div
          ref={containerRef}
          className="relative luxury-surface rounded-2xl overflow-hidden border border-white/10 min-h-[216px] flex flex-col justify-between px-4 sm:px-8 pt-8 pb-4"
        >
          <canvas
            ref={canvasRef}
            className="absolute inset-0 block w-full h-full cursor-pointer"
          />

          <div className="pointer-events-none relative z-10 flex-1 grid grid-cols-2 lg:grid-cols-4 items-center text-center gap-y-6 lg:gap-y-0 lg:divide-x divide-white/10">
            {t.band.labels.slice(0, 4).map((label, idx) => (
              <div
                key={idx}
                className="px-3 sm:px-5 flex flex-col items-center justify-center gap-1.5"
              >
                <span className="font-mono text-[10px] tracking-[0.22em] text-accent/80 tabular-nums">
                  0{idx + 1}
                </span>
                <span
                  className={`font-display text-lg sm:text-xl md:text-2xl xl:text-[26px] font-extrabold uppercase tracking-[0.06em] leading-[1.08] [text-wrap:balance] ${
                    idx === 3 ? 'gold-gradient-text' : 'text-[var(--text-page)]/95'
                  }`}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>

          <div className="pointer-events-none relative z-10 pt-5 text-center font-mono text-[10px] tracking-[0.2em] text-zinc-500">
            {t.band.hint}
          </div>
        </div>
      </div>

      {/* Dual Kinetic Marquee Strip (Forced LTR track geometry so RTL doesn't break CSS translateX) */}
      <div dir="ltr" className="marquee-track border-y border-white/10 bg-white/[0.012] overflow-hidden select-none">
        <div className="py-3.5 border-b border-white/[0.06] flex whitespace-nowrap">
          <div className="animate-marquee-left flex items-center shrink-0">
            {[...t.band.tickerPrimary, ...t.band.tickerPrimary].map((item, idx) => (
              <span
                key={`p1-${idx}`}
                className="font-display text-sm sm:text-base font-bold tracking-[0.18em] text-zinc-200 mx-6 flex items-center gap-6"
              >
                <span>{item}</span>
                <span className="text-accent text-xs" aria-hidden="true">
                  ✦
                </span>
              </span>
            ))}
          </div>
          <div aria-hidden="true" className="animate-marquee-left flex items-center shrink-0">
            {[...t.band.tickerPrimary, ...t.band.tickerPrimary].map((item, idx) => (
              <span
                key={`p2-${idx}`}
                className="font-display text-sm sm:text-base font-bold tracking-[0.18em] text-zinc-200 mx-6 flex items-center gap-6"
              >
                <span>{item}</span>
                <span className="text-accent text-xs">✦</span>
              </span>
            ))}
          </div>
        </div>

        <div className="py-2.5 flex whitespace-nowrap">
          <div className="animate-marquee-right flex items-center shrink-0">
            {[...t.band.tickerSecondary, ...t.band.tickerSecondary].map((item, idx) => (
              <span
                key={`s1-${idx}`}
                className="font-mono text-[11px] tracking-[0.18em] text-zinc-500 mx-6 flex items-center gap-6"
              >
                <span>{item}</span>
                <span className="text-zinc-700" aria-hidden="true">
                  ·
                </span>
              </span>
            ))}
          </div>
          <div aria-hidden="true" className="animate-marquee-right flex items-center shrink-0">
            {[...t.band.tickerSecondary, ...t.band.tickerSecondary].map((item, idx) => (
              <span
                key={`s2-${idx}`}
                className="font-mono text-[11px] tracking-[0.18em] text-zinc-500 mx-6 flex items-center gap-6"
              >
                <span>{item}</span>
                <span className="text-zinc-700">·</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
