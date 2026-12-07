import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowRight, Sparkles} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import {
  SITE_INFO,
  SITE_THEMES,
  getLiveThemeId,
  type SiteThemeId,
} from '../data/siteContent';

interface StartupIntroProps {
  publicName?: string;
  themeId?: SiteThemeId;
  onComplete: () => void;
}

interface IntroStar {
  angle: number;
  startDist: number;
  targetDist: number;
  dist: number;
  angularSpeed: number;
  size: number;
  alpha: number;
  twinklePhase: number;
  accent: boolean;
  floatX: number;
  floatY: number;
  floatSpeed: number;
}

const AUTO_EXIT_MS = 5200;

export function StartupIntro({
  publicName,
  themeId: propThemeId,
  onComplete,
}: StartupIntroProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [liveThemeId, setLiveThemeId] = useState<SiteThemeId>(() => propThemeId ?? getLiveThemeId());
  const themeId = propThemeId ?? liveThemeId;
  const themeIdRef = useRef<SiteThemeId>(themeId);
  themeIdRef.current = themeId;
  const [exiting, setExiting] = useState(false);
  const exitingRef = useRef(false);
  const completedRef = useRef(false);
  const pointerOffsetRef = useRef({x: 0, y: 0});

  useEffect(() => {
    const syncTheme = () => setLiveThemeId(propThemeId ?? getLiveThemeId());
    syncTheme();
    window.addEventListener('site-theme-change', syncTheme);
    return () => window.removeEventListener('site-theme-change', syncTheme);
  }, [propThemeId]);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }, [onComplete]);

  const triggerExit = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    setExiting(true);
    window.setTimeout(finishIntro, 560);
  }, [finishIntro]);

  useEffect(() => {
    const autoDelay = prefersReducedMotion ? 2200 : AUTO_EXIT_MS;
    const exitTimer = window.setTimeout(triggerExit, autoDelay);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(exitTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [prefersReducedMotion, triggerExit]);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const onPointerMove = (e: PointerEvent) => {
      const nx = e.clientX / Math.max(1, width) - 0.5;
      const ny = e.clientY / Math.max(1, height) - 0.5;
      pointerOffsetRef.current = {x: nx * 18, y: ny * 14};
    };

    const maxExtent = Math.hypot(width, height) * 0.58;
    const stars: IntroStar[] = Array.from({length: 145}, () => {
      const startDist = 200 + Math.random() * maxExtent;
      return {
        angle: Math.random() * Math.PI * 2,
        startDist,
        targetDist: 105 + Math.random() * 195,
        dist: startDist,
        angularSpeed: (0.003 + Math.random() * 0.0065) * (Math.random() < 0.5 ? 1 : -1),
        size: Math.random() < 0.28 ? 2.25 : 1.35,
        alpha: 0.35 + Math.random() * 0.65,
        twinklePhase: Math.random() * Math.PI * 2,
        accent: Math.random() < 0.68,
        floatX: Math.random() * width,
        floatY: Math.random() * height,
        floatSpeed: 0.9 + Math.random() * 2.2,
      };
    });

    const startTime = performance.now();
    let rafId = 0;

    const render = (now: number) => {
      const activeTheme = themeIdRef.current || getLiveThemeId();
      const {accentRgb, accentLightRgb} = SITE_THEMES[activeTheme] || SITE_THEMES['gold-obsidian'];
      const elapsed = now - startTime;
      const convergeProgress = Math.min(1, elapsed / 1700);
      const easedConverge = 1 - Math.pow(1 - convergeProgress, 3);

      ctx.clearRect(0, 0, width, height);

      const cx = width / 2 + pointerOffsetRef.current.x;
      const cy = height / 2 + pointerOffsetRef.current.y;

      const breathe = Math.sin(elapsed * 0.0022) * 18;
      const glowRadius = exitingRef.current ? 460 : 140 + easedConverge * 210 + breathe;
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowRadius);
      glow.addColorStop(0, `rgba(${accentRgb}, 0.19)`);
      glow.addColorStop(0.45, `rgba(${accentRgb}, 0.06)`);
      glow.addColorStop(1, 'rgba(5, 5, 5, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      if (activeTheme === 'silver-black') {
        // Horizontal platinum laser scanline + vertical falling mercury streaks
        const scanY = (elapsed * 0.22) % height;
        const beam = ctx.createLinearGradient(0, scanY - 36, 0, scanY + 36);
        beam.addColorStop(0, `rgba(${accentRgb}, 0)`);
        beam.addColorStop(0.5, `rgba(${accentLightRgb}, 0.14)`);
        beam.addColorStop(1, `rgba(${accentRgb}, 0)`);
        ctx.fillStyle = beam;
        ctx.fillRect(0, scanY - 36, width, 72);

        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          s.floatY += exitingRef.current ? s.floatSpeed * 4 : s.floatSpeed;
          if (s.floatY > height + 40) {
            s.floatY = -20;
            s.floatX = Math.random() * width;
          }
          const x = s.floatX + pointerOffsetRef.current.x * 0.4;
          const y = s.floatY;
          const tailLen = exitingRef.current ? 44 : 18 + s.size * 5;

          const grad = ctx.createLinearGradient(x, y - tailLen, x, y);
          grad.addColorStop(0, `rgba(${accentRgb}, 0)`);
          grad.addColorStop(1, s.accent ? `rgba(${accentLightRgb}, ${s.alpha})` : `rgba(255,255,255,${s.alpha * 0.65})`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = s.size * 0.7;
          ctx.beginPath();
          ctx.moveTo(x, y - tailLen);
          ctx.lineTo(x, y);
          ctx.stroke();

          ctx.fillStyle = `rgba(${accentLightRgb}, ${s.alpha})`;
          ctx.fillRect(x - 1, y - 1, 2.2, 2.2);
        }
      } else if (activeTheme === 'emerald-obsidian') {
        // Emerald Aurora Ribbons + Ascending Noor Fireflies
        for (let w = 0; w < 3; w++) {
          ctx.beginPath();
          const baseY = cy + (w - 1) * 95;
          for (let x = 0; x <= width; x += 22) {
            const y =
              baseY +
              Math.sin(x * 0.006 + elapsed * 0.0018 + w * 1.3) * 38 +
              Math.cos(x * 0.003 - elapsed * 0.0011) * 20;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = `rgba(${accentRgb}, ${0.15 - w * 0.03})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          s.floatY -= exitingRef.current ? s.floatSpeed * 4 : s.floatSpeed * 0.75;
          s.floatX += Math.sin(elapsed * 0.002 + s.twinklePhase) * 0.45;
          if (s.floatY < -20) {
            s.floatY = height + 20;
            s.floatX = Math.random() * width;
          }
          const twinkle = 0.6 + 0.4 * Math.sin(elapsed * 0.0045 + s.twinklePhase);
          ctx.fillStyle = s.accent
            ? `rgba(${accentLightRgb}, ${s.alpha * twinkle})`
            : `rgba(${accentRgb}, ${s.alpha * twinkle * 0.8})`;
          ctx.beginPath();
          ctx.arc(s.floatX, s.floatY, s.size * 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (activeTheme === 'bronze-obsidian') {
        // Bronze Solar Orbital Arcs + Sweeping Comet Sparks
        ctx.save();
        ctx.translate(cx, cy);
        for (let ring = 1; ring <= 3; ring++) {
          ctx.beginPath();
          const aStart = elapsed * 0.0008 * (ring % 2 === 0 ? 1 : -1) + ring;
          ctx.ellipse(0, 0, 120 * ring, 72 * ring, ring * 0.35, aStart, aStart + Math.PI * 1.25);
          ctx.strokeStyle = `rgba(${accentRgb}, ${0.26 - ring * 0.05})`;
          ctx.lineWidth = 1.15;
          ctx.stroke();
        }
        ctx.restore();

        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          s.angle += s.angularSpeed * (exitingRef.current ? 3.2 : 1.35);
          const targetR = 95 + (i % 6) * 42;
          s.dist += ((exitingRef.current ? s.dist + 18 : targetR) - s.dist) * 0.08;
          const x = cx + Math.cos(s.angle) * s.dist;
          const y = cy + Math.sin(s.angle) * s.dist * 0.68;
          const tailX = cx + Math.cos(s.angle - s.angularSpeed * 6) * s.dist;
          const tailY = cy + Math.sin(s.angle - s.angularSpeed * 6) * s.dist * 0.68;

          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(tailX, tailY);
          ctx.strokeStyle = s.accent
            ? `rgba(${accentLightRgb}, ${s.alpha * 0.5})`
            : `rgba(${accentRgb}, ${s.alpha * 0.35})`;
          ctx.lineWidth = 1.1;
          ctx.stroke();

          ctx.fillStyle = `rgba(${accentRgb}, ${s.alpha})`;
          ctx.beginPath();
          ctx.arc(x, y, s.size, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Gold & Obsidian: Classic swirling stardust convergence + constellation links
        const coords: Array<{x: number; y: number; accent: boolean}> = [];
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          s.angle += s.angularSpeed * (exitingRef.current ? 2.8 : 1);

          if (exitingRef.current) {
            s.dist += 11 + i * 0.09;
          } else {
            const desired = s.startDist + (s.targetDist - s.startDist) * easedConverge;
            s.dist += (desired - s.dist) * 0.11;
          }

          const x = cx + Math.cos(s.angle) * s.dist;
          const y = cy + Math.sin(s.angle) * s.dist;
          coords.push({x, y, accent: s.accent});

          const twinkle = 0.68 + 0.32 * Math.sin(elapsed * 0.004 + s.twinklePhase);
          const alpha = Math.min(1, s.alpha * twinkle);

          ctx.fillStyle = s.accent
            ? `rgba(${accentRgb}, ${alpha})`
            : `rgba(245, 242, 234, ${alpha * 0.85})`;
          ctx.beginPath();
          ctx.arc(x, y, s.size, 0, Math.PI * 2);
          ctx.fill();

          if ((!exitingRef.current && convergeProgress < 0.94) || exitingRef.current) {
            const tailOffset = exitingRef.current ? -18 : 14;
            const tailX = cx + Math.cos(s.angle - s.angularSpeed * 5) * (s.dist + tailOffset);
            const tailY = cy + Math.sin(s.angle - s.angularSpeed * 5) * (s.dist + tailOffset);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(tailX, tailY);
            ctx.strokeStyle = s.accent
              ? `rgba(${accentRgb}, ${alpha * 0.34})`
              : `rgba(245, 242, 234, ${alpha * 0.2})`;
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
        }

        if (!exitingRef.current && convergeProgress > 0.65) {
          const linkOpacity = Math.min(1, (convergeProgress - 0.65) / 0.35) * 0.14;
          ctx.lineWidth = 0.65;
          for (let i = 0; i < 42; i++) {
            const a = coords[i];
            const b = coords[(i + 7) % 42];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < 130) {
              ctx.strokeStyle = `rgba(${accentRgb}, ${linkOpacity * (1 - d / 130)})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, {passive: true});

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [prefersReducedMotion]);

  const displayName = (publicName || SITE_INFO.publicName).toUpperCase();

  return (
    <motion.div
      aria-label="Opening welcome animation"
      initial={{opacity: 1}}
      animate={exiting ? {opacity: 0, scale: prefersReducedMotion ? 1 : 1.03} : {opacity: 1, scale: 1}}
      transition={{duration: 0.55, ease: [0.16, 1, 0.3, 1]}}
      className="fixed inset-0 z-[60] bg-[var(--bg-page)] flex flex-col items-center justify-center overflow-hidden select-none"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      />

      {/* Framing Architectural Corner Brackets */}
      {!prefersReducedMotion && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-5 sm:inset-8">
          <motion.span
            initial={{opacity: 0, scale: 0.85}}
            animate={{opacity: 0.55, scale: 1}}
            transition={{duration: 0.8, delay: 0.15}}
            className="absolute top-0 left-0 w-7 h-7 border-t border-l border-accent/60"
          />
          <motion.span
            initial={{opacity: 0, scale: 0.85}}
            animate={{opacity: 0.55, scale: 1}}
            transition={{duration: 0.8, delay: 0.25}}
            className="absolute top-0 right-0 w-7 h-7 border-t border-r border-accent/60"
          />
          <motion.span
            initial={{opacity: 0, scale: 0.85}}
            animate={{opacity: 0.55, scale: 1}}
            transition={{duration: 0.8, delay: 0.35}}
            className="absolute bottom-0 left-0 w-7 h-7 border-b border-l border-accent/60"
          />
          <motion.span
            initial={{opacity: 0, scale: 0.85}}
            animate={{opacity: 0.55, scale: 1}}
            transition={{duration: 0.8, delay: 0.45}}
            className="absolute bottom-0 right-0 w-7 h-7 border-b border-r border-accent/60"
          />
        </div>
      )}

      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-3xl">
        {/* Theme-Signature Center Emblem */}
        <motion.div
          initial={prefersReducedMotion ? false : {scale: 0.65, opacity: 0}}
          animate={{scale: 1, opacity: 1}}
          transition={{duration: 0.9, ease: [0.16, 1, 0.3, 1]}}
          className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center"
        >
          {!prefersReducedMotion && (
            <motion.span
              aria-hidden="true"
              initial={{scale: 0.7, opacity: 0.6}}
              animate={{scale: 1.75, opacity: 0}}
              transition={{
                duration: themeId === 'emerald-obsidian' ? 2.8 : 2.1,
                delay: 0.75,
                repeat: Infinity,
                repeatDelay: 0.8,
                ease: 'easeOut',
              }}
              className={`absolute inset-2 border border-accent/45 ${
                themeId === 'silver-black' ? 'rotate-45 rounded-lg' : 'rounded-full'
              }`}
            />
          )}

          {/* Outer Ring */}
          <motion.svg
            viewBox="0 0 120 120"
            className="absolute inset-0 w-full h-full"
            animate={prefersReducedMotion ? undefined : {rotate: 360}}
            transition={{
              duration: themeId === 'silver-black' ? 14 : 24,
              repeat: Infinity,
              ease: 'linear',
            }}
          >
            {themeId === 'silver-black' ? (
              <rect
                x="14"
                y="14"
                width="92"
                height="92"
                rx="8"
                fill="none"
                stroke="rgba(var(--accent-rgb), 0.38)"
                strokeWidth="1"
                strokeDasharray="10 6"
              />
            ) : (
              <circle
                cx="60"
                cy="60"
                r="57"
                fill="none"
                stroke="rgba(var(--accent-rgb), 0.32)"
                strokeWidth="0.9"
                strokeDasharray={themeId === 'bronze-obsidian' ? '2 4' : '6 6'}
              />
            )}
          </motion.svg>

          {/* Inner Ring */}
          <motion.svg
            viewBox="0 0 120 120"
            className="absolute inset-2 w-[calc(100%-1rem)] h-[calc(100%-1rem)]"
            animate={prefersReducedMotion ? undefined : {rotate: -360}}
            transition={{
              duration: themeId === 'bronze-obsidian' ? 12 : 18,
              repeat: Infinity,
              ease: 'linear',
            }}
          >
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke="rgba(var(--accent-light-rgb), 0.24)"
              strokeWidth="0.9"
              strokeDasharray="2 9"
            />
          </motion.svg>

          {/* Drawing Architectural Mihrab Arch & Crescent Seal */}
          <svg
            viewBox="0 0 100 100"
            className="w-22 h-22 sm:w-24 sm:h-24 drop-shadow-[0_0_26px_rgba(var(--accent-rgb),0.5)]"
          >
            <motion.circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="1.25"
              initial={prefersReducedMotion ? false : {pathLength: 0, opacity: 0.3}}
              animate={{pathLength: 1, opacity: 0.95}}
              transition={{duration: 1.0, ease: [0.16, 1, 0.3, 1]}}
            />
            <motion.path
              d="M30 70 V45 C30 33 40 24 50 18 C60 24 70 33 70 45 V70"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={prefersReducedMotion ? false : {pathLength: 0}}
              animate={{pathLength: 1}}
              transition={{duration: 0.95, delay: 0.2, ease: [0.16, 1, 0.3, 1]}}
            />
            <motion.path
              d="M24 70 H76"
              fill="none"
              stroke="var(--accent-light)"
              strokeWidth="1.35"
              strokeLinecap="round"
              initial={prefersReducedMotion ? false : {pathLength: 0}}
              animate={{pathLength: 1}}
              transition={{duration: 0.6, delay: 0.45, ease: [0.16, 1, 0.3, 1]}}
            />
            <motion.path
              d="M54.5 39.5 A9 9 0 1 0 58.2 55.6 A7.1 7.1 0 1 1 54.5 39.5 Z"
              fill="var(--accent)"
              initial={prefersReducedMotion ? false : {scale: 0, opacity: 0}}
              animate={{scale: 1, opacity: 1}}
              transition={{duration: 0.5, delay: 0.72, ease: [0.16, 1, 0.3, 1]}}
            />
          </svg>
        </motion.div>

        {/* Greeting */}
        <motion.div
          initial={prefersReducedMotion ? false : {opacity: 0, y: 12, letterSpacing: '0.42em'}}
          animate={{opacity: 1, y: 0, letterSpacing: '0.26em'}}
          transition={{duration: 0.7, delay: 0.65, ease: [0.16, 1, 0.3, 1]}}
          className="mt-7 inline-flex items-center gap-2 font-mono text-[11px] sm:text-xs uppercase text-accent"
        >
          <Sparkles className="w-3.5 h-3.5 text-accent" />
          <span>ASSALAMU ALAIKUM</span>
        </motion.div>

        {/* Hero Name Reveal with Luminous Sweep */}
        <div className="relative overflow-hidden mt-3 px-2 py-1">
          <motion.h1
            initial={prefersReducedMotion ? false : {opacity: 0, y: 18, scale: 0.96}}
            animate={{opacity: 1, y: 0, scale: 1}}
            transition={{duration: 0.75, delay: 0.9, ease: [0.16, 1, 0.3, 1]}}
            className="font-display text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-[0.06em] gold-gradient-text [text-wrap:balance]"
          >
            {displayName}
          </motion.h1>

          {!prefersReducedMotion && (
            <motion.span
              aria-hidden="true"
              initial={{x: '-120%'}}
              animate={{x: '220%'}}
              transition={{duration: 1.25, delay: 1.55, ease: [0.16, 1, 0.3, 1]}}
              className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent -skew-x-12"
            />
          )}
        </div>

        {/* Symmetrical Hairline Divider */}
        <motion.div
          initial={prefersReducedMotion ? false : {scaleX: 0, opacity: 0}}
          animate={{scaleX: 1, opacity: 1}}
          transition={{duration: 0.65, delay: 1.15, ease: [0.16, 1, 0.3, 1]}}
          className="mt-4 h-px w-52 sm:w-72 bg-gradient-to-r from-transparent via-accent/85 to-transparent"
        />

        {/* Subtle Craft Tagline */}
        <motion.p
          initial={prefersReducedMotion ? false : {opacity: 0, y: 8}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.55, delay: 1.32, ease: [0.16, 1, 0.3, 1]}}
          className="mt-4 font-mono text-[10px] sm:text-xs uppercase tracking-[0.22em] text-zinc-400"
        >
          QUR&apos;AN · HADITH · CALLIGRAPHY · CREATIVE ART
        </motion.p>

        {/* Primary Enter Button + Progress Bar */}
        <motion.div
          initial={prefersReducedMotion ? false : {opacity: 0, y: 12}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.55, delay: 1.45, ease: [0.16, 1, 0.3, 1]}}
          className="mt-9 flex flex-col items-center gap-3"
        >
          <button
            type="button"
            onClick={triggerExit}
            className="inline-flex items-center gap-2.5 px-6 py-3 text-xs sm:text-sm font-semibold rounded-full gold-button cursor-pointer"
          >
            <span>Enter &amp; Select Language</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="w-44 h-[2px] bg-white/10 rounded-full overflow-hidden">
            <motion.div
              initial={{scaleX: 0}}
              animate={{scaleX: 1}}
              transition={{
                duration: (prefersReducedMotion ? 2200 : AUTO_EXIT_MS) / 1000,
                ease: 'linear',
              }}
              style={{transformOrigin: 'left'}}
              className="h-full w-full bg-gradient-to-r from-accent via-accent-light to-accent"
            />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
