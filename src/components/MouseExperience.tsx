import {useEffect, useRef} from 'react';
import {useReducedMotion} from 'motion/react';
import {getLiveThemeId, getLiveThemeRgb} from '../data/siteContent';

interface TrailSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  accent: boolean;
}

interface ClickPulse {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

type CursorMode = 'default' | 'interactive' | 'media' | 'text';

export function MouseExperience() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (prefersReducedMotion) return;
    if (typeof window === 'undefined') return;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    if (!finePointer) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let rawX = -999;
    let rawY = -999;
    let lastSpawnX = -999;
    let lastSpawnY = -999;
    let ringX = -999;
    let ringY = -999;
    let currentRadius = 15;
    let targetRadius = 15;
    let currentOpacity = 0;
    let targetOpacity = 0;
    let angle = 0;
    let cursorMode: CursorMode = 'default';
    let isPressed = false;
    let activeSurface: HTMLElement | null = null;
    let activeMagnetic: HTMLElement | null = null;

    const sparks: TrailSpark[] = [];
    const pulses: ClickPulse[] = [];
    const ribbon: {x: number; y: number; alpha: number}[] = [];

    const clearActiveSurface = () => {
      if (activeSurface) {
        activeSurface.style.removeProperty('--mx');
        activeSurface.style.removeProperty('--my');
        activeSurface = null;
      }
    };

    const clearMagnetic = () => {
      if (activeMagnetic) {
        activeMagnetic.style.removeProperty('--mag-x');
        activeMagnetic.style.removeProperty('--mag-y');
        activeMagnetic = null;
      }
    };

    const detectMode = (target: EventTarget | null): CursorMode => {
      if (!(target instanceof Element)) return 'default';
      if (target.closest('input, textarea, select, [contenteditable="true"]')) {
        return 'text';
      }
      if (target.closest('[data-cursor="media"]')) {
        return 'media';
      }
      if (target.closest('a, button, [role="button"], label[for]')) {
        return 'interactive';
      }
      return 'default';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;

      rawX = e.clientX;
      rawY = e.clientY;

      if (ringX < -500) {
        ringX = rawX;
        ringY = rawY;
        lastSpawnX = rawX;
        lastSpawnY = rawY;
      }

      cursorMode = detectMode(e.target);
      targetOpacity = cursorMode === 'text' ? 0.12 : 1;
      targetRadius =
        cursorMode === 'interactive'
          ? 24
          : cursorMode === 'media'
            ? 28
            : cursorMode === 'text'
              ? 10
              : 16;

      const targetEl = e.target instanceof Element ? e.target : null;
      const surface = targetEl?.closest('.luxury-surface') as HTMLElement | null;
      if (surface) {
        if (activeSurface && activeSurface !== surface) {
          clearActiveSurface();
        }
        activeSurface = surface;
        const rect = surface.getBoundingClientRect();
        surface.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        surface.style.setProperty('--my', `${e.clientY - rect.top}px`);
      } else {
        clearActiveSurface();
      }

      const magEl = targetEl?.closest('.gold-button') as HTMLElement | null;
      if (magEl && !(magEl as HTMLButtonElement).disabled) {
        if (activeMagnetic && activeMagnetic !== magEl) {
          clearMagnetic();
        }
        activeMagnetic = magEl;
        const rect = magEl.getBoundingClientRect();
        const relX = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
        const relY = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
        magEl.style.setProperty('--mag-x', `${(relX * 4.5).toFixed(2)}px`);
        magEl.style.setProperty('--mag-y', `${(relY * 3.5).toFixed(2)}px`);
      } else {
        clearMagnetic();
      }

      const themeId = getLiveThemeId();
      const distMoved = Math.hypot(rawX - lastSpawnX, rawY - lastSpawnY);
      if (distMoved > 6 && cursorMode !== 'text') {
        ribbon.push({x: rawX, y: rawY, alpha: 0.42});
        if (ribbon.length > 18) ribbon.shift();

        const spawnCount = Math.min(3, Math.floor(distMoved / 14) + 1);
        for (let i = 0; i < spawnCount; i++) {
          if (sparks.length > 90) sparks.shift();
          const spreadAngle = Math.random() * Math.PI * 2;
          const speed = 0.25 + Math.random() * 0.7;
          sparks.push({
            x: rawX + (Math.random() - 0.5) * 6,
            y: rawY + (Math.random() - 0.5) * 6,
            vx: Math.cos(spreadAngle) * speed,
            vy:
              themeId === 'emerald-obsidian'
                ? -0.45 - Math.random() * 0.55
                : Math.sin(spreadAngle) * speed - 0.15,
            life: 0,
            maxLife: 24 + Math.random() * 18,
            size: Math.random() < 0.35 ? 2.1 : 1.35,
            accent: Math.random() < 0.72,
          });
        }
        lastSpawnX = rawX;
        lastSpawnY = rawY;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      isPressed = true;
      rawX = e.clientX;
      rawY = e.clientY;

      pulses.push({
        x: rawX,
        y: rawY,
        radius: 6,
        maxRadius: cursorMode === 'interactive' ? 48 : 38,
        alpha: 0.72,
      });

      const themeId = getLiveThemeId();
      for (let i = 0; i < 12; i++) {
        if (sparks.length > 105) sparks.shift();
        const a = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.25;
        const spd = 1.2 + Math.random() * 1.9;
        sparks.push({
          x: rawX,
          y: rawY,
          vx: Math.cos(a) * spd,
          vy: themeId === 'emerald-obsidian' ? -Math.abs(Math.sin(a) * spd) - 0.5 : Math.sin(a) * spd,
          life: 0,
          maxLife: 26 + Math.random() * 14,
          size: Math.random() < 0.5 ? 2.2 : 1.5,
          accent: i % 3 !== 0,
        });
      }
    };

    const onPointerUp = () => {
      isPressed = false;
    };

    const onPointerLeave = () => {
      targetOpacity = 0;
      clearActiveSurface();
      clearMagnetic();
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, {passive: true});
    window.addEventListener('pointerdown', onPointerDown, {passive: true});
    window.addEventListener('pointerup', onPointerUp, {passive: true});
    document.addEventListener('mouseleave', onPointerLeave);

    let rafId = 0;
    const render = (now: number) => {
      const themeId = getLiveThemeId();
      const {accentRgb, accentLightRgb} = getLiveThemeRgb();
      ctx.clearRect(0, 0, width, height);

      ringX += (rawX - ringX) * 0.22;
      ringY += (rawY - ringY) * 0.22;
      const desiredR = isPressed ? targetRadius * 0.78 : targetRadius;
      currentRadius += (desiredR - currentRadius) * 0.22;
      currentOpacity += (targetOpacity - currentOpacity) * 0.16;
      angle += cursorMode === 'interactive' ? 0.032 : 0.015;

      // 1. Hairline metallic cursor ribbon trail
      for (let i = ribbon.length - 1; i >= 0; i--) {
        ribbon[i].alpha *= 0.87;
        if (ribbon[i].alpha < 0.02) {
          ribbon.splice(i, 1);
        }
      }
      if (ribbon.length > 1) {
        for (let i = 1; i < ribbon.length; i++) {
          const prev = ribbon[i - 1];
          const curr = ribbon[i];
          const progress = i / ribbon.length;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.strokeStyle =
            themeId === 'silver-black'
              ? `rgba(${accentLightRgb}, ${curr.alpha * progress * 0.6})`
              : `rgba(${accentRgb}, ${curr.alpha * progress * 0.55})`;
          ctx.lineWidth = themeId === 'silver-black' ? 1.0 : 1.3 * progress;
          ctx.stroke();
        }
      }

      // 2. Sparks per theme
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.96;
        s.vy *= 0.96;
        s.life += 1;

        const progress = s.life / s.maxLife;
        if (progress >= 1) {
          sparks.splice(i, 1);
          continue;
        }
        const alpha = (1 - progress) * 0.85;
        ctx.fillStyle = s.accent
          ? `rgba(${accentRgb}, ${alpha})`
          : `rgba(245, 242, 234, ${alpha * 0.85})`;
        if (themeId === 'silver-black') {
          const sz = s.size * (1 - progress * 0.35) * 1.4;
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * (1 - progress * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Expanding click pulses per theme
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i];
        p.radius += (p.maxRadius - p.radius) * 0.16 + 1.1;
        p.alpha *= 0.9;
        if (p.alpha < 0.03) {
          pulses.splice(i, 1);
          continue;
        }

        if (themeId === 'silver-black') {
          // Diamond sonar click pulse
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.PI / 4);
          ctx.strokeStyle = `rgba(${accentLightRgb}, ${p.alpha})`;
          ctx.lineWidth = 1.2;
          ctx.strokeRect(-p.radius * 0.7, -p.radius * 0.7, p.radius * 1.4, p.radius * 1.4);
          ctx.restore();
        } else if (themeId === 'bronze-obsidian') {
          // Sunburst 8-tick pulse
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.strokeStyle = `rgba(${accentRgb}, ${p.alpha})`;
          ctx.lineWidth = 1.15;
          for (let ray = 0; ray < 8; ray++) {
            const rAng = (Math.PI * 2 * ray) / 8;
            ctx.beginPath();
            ctx.moveTo(Math.cos(rAng) * (p.radius * 0.55), Math.sin(rAng) * (p.radius * 0.55));
            ctx.lineTo(Math.cos(rAng) * p.radius, Math.sin(rAng) * p.radius);
            ctx.stroke();
          }
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${accentRgb}, ${p.alpha})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // 4. Signature Precision Reticle around pointer per theme
      if (currentOpacity > 0.02 && ringX > -200) {
        ctx.save();
        ctx.translate(ringX, ringY);
        ctx.globalAlpha = currentOpacity;

        if (cursorMode === 'interactive' || cursorMode === 'media') {
          const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, currentRadius * 1.4);
          glow.addColorStop(0, `rgba(${accentRgb}, 0.16)`);
          glow.addColorStop(1, `rgba(${accentRgb}, 0)`);
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, 0, currentRadius * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }

        if (themeId === 'silver-black') {
          // Sleek rotating platinum diamond reticle + corner ticks
          ctx.rotate(angle * 0.85);
          const half = currentRadius * 0.92;
          ctx.strokeStyle = `rgba(${accentLightRgb}, 0.85)`;
          ctx.lineWidth = 1.15;
          ctx.strokeRect(-half, -half, half * 2, half * 2);

          ctx.rotate(Math.PI / 4);
          ctx.strokeStyle = `rgba(${accentRgb}, 0.45)`;
          ctx.lineWidth = 0.85;
          ctx.strokeRect(-half * 0.76, -half * 0.76, half * 1.52, half * 1.52);
        } else if (themeId === 'emerald-obsidian') {
          // Breathing harmonic rings + 3 orbiting firefly moons
          const pulseScale = 1 + Math.sin(now * 0.006) * 0.08;
          ctx.beginPath();
          ctx.arc(0, 0, currentRadius * pulseScale, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${accentRgb}, 0.62)`;
          ctx.lineWidth = 1.1;
          ctx.stroke();

          ctx.rotate(angle);
          ctx.fillStyle = `rgb(${accentLightRgb})`;
          for (let sat = 0; sat < 3; sat++) {
            const sa = (Math.PI * 2 * sat) / 3;
            ctx.beginPath();
            ctx.arc(Math.cos(sa) * (currentRadius + 4), Math.sin(sa) * (currentRadius + 4), 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (themeId === 'bronze-obsidian') {
          // Astrolabe compass ticks reticle
          ctx.beginPath();
          ctx.arc(0, 0, currentRadius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${accentRgb}, 0.55)`;
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.rotate(-angle * 0.9);
          ctx.strokeStyle = `rgba(${accentLightRgb}, 0.9)`;
          ctx.lineWidth = 1.3;
          for (let t = 0; t < 8; t++) {
            const ta = (Math.PI * 2 * t) / 8;
            const inner = t % 2 === 0 ? currentRadius - 2 : currentRadius + 1;
            const outer = currentRadius + 5;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ta) * inner, Math.sin(ta) * inner);
            ctx.lineTo(Math.cos(ta) * outer, Math.sin(ta) * outer);
            ctx.stroke();
          }
        } else {
          // Gold & Obsidian: Segmented orbital arcs + twin dots
          ctx.beginPath();
          ctx.arc(0, 0, currentRadius, 0, Math.PI * 2);
          ctx.strokeStyle =
            cursorMode === 'interactive' || cursorMode === 'media'
              ? `rgba(${accentRgb}, 0.68)`
              : 'rgba(245, 242, 234, 0.24)';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.rotate(angle);
          ctx.strokeStyle = `rgba(${accentRgb}, 0.92)`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, currentRadius + 3.5, -0.45, 0.45);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 0, currentRadius + 3.5, Math.PI - 0.45, Math.PI + 0.45);
          ctx.stroke();

          ctx.fillStyle = `rgb(${accentRgb})`;
          ctx.beginPath();
          ctx.arc(currentRadius + 3.5, 0, 1.4, 0, Math.PI * 2);
          ctx.arc(-(currentRadius + 3.5), 0, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('mouseleave', onPointerLeave);
      clearActiveSurface();
      clearMagnetic();
    };
  }, [prefersReducedMotion]);

  if (prefersReducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40"
    />
  );
}
