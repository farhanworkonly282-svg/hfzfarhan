import {useEffect, useRef} from 'react';
import {useReducedMotion} from 'motion/react';
import {getLiveThemeId, getLiveThemeRgb} from '../data/siteContent';

interface ConstellationPulse {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

interface SilverDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
  alpha: number;
}

export function ParticleConstellation() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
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

    const count = Math.min(68, Math.max(30, Math.floor((width * height) / 24000)));
    const nodes = Array.from({length: count}, (_, i) => {
      const vx = (Math.random() - 0.5) * 0.28;
      const vy = (Math.random() - 0.5) * 0.28;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx,
        vy,
        baseVx: vx,
        baseVy: vy,
        r: Math.random() * 1.45 + 0.8,
        accent: Math.random() < 0.3,
        phase: Math.random() * Math.PI * 2,
        orbitAngle: (i / count) * Math.PI * 2,
        orbitSpeed: (0.002 + Math.random() * 0.002) * (i % 2 === 0 ? 1 : -1),
      };
    });

    const silverDrops: SilverDrop[] = Array.from({length: 26}, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      speed: 1.4 + Math.random() * 2.1,
      len: 24 + Math.random() * 44,
      alpha: 0.08 + Math.random() * 0.18,
    }));

    const pointer = {x: -9999, y: -9999};
    const smoothPointer = {x: -9999, y: -9999};
    const pulses: ConstellationPulse[] = [];

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (smoothPointer.x < -500) {
        smoothPointer.x = e.clientX;
        smoothPointer.y = e.clientY;
      }
    };

    const onPointerLeave = () => {
      pointer.x = -9999;
      pointer.y = -9999;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (prefersReducedMotion) return;
      pulses.push({
        x: e.clientX,
        y: e.clientY,
        radius: 10,
        maxRadius: 290,
        alpha: 0.46,
      });
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, {passive: true});
    window.addEventListener('pointerdown', onPointerDown, {passive: true});
    document.addEventListener('mouseleave', onPointerLeave);

    const drawFrame = (now: number) => {
      const themeId = getLiveThemeId();
      const {accentRgb, accentLightRgb} = getLiveThemeRgb();
      ctx.clearRect(0, 0, width, height);

      if (pointer.x > -500) {
        smoothPointer.x += (pointer.x - smoothPointer.x) * 0.14;
        smoothPointer.y += (pointer.y - smoothPointer.y) * 0.14;
      } else {
        smoothPointer.x = -9999;
        smoothPointer.y = -9999;
      }

      // Theme-specific background layer
      if (!prefersReducedMotion && themeId === 'silver-black') {
        // Vertical platinum light-rain streaks
        ctx.lineWidth = 0.85;
        for (let i = 0; i < silverDrops.length; i++) {
          const d = silverDrops[i];
          d.y += d.speed;
          if (d.y - d.len > height) {
            d.y = -10;
            d.x = Math.random() * width;
          }
          const grad = ctx.createLinearGradient(d.x, d.y - d.len, d.x, d.y);
          grad.addColorStop(0, `rgba(${accentRgb}, 0)`);
          grad.addColorStop(1, `rgba(${accentLightRgb}, ${d.alpha})`);
          ctx.strokeStyle = grad;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y - d.len);
          ctx.lineTo(d.x, d.y);
          ctx.stroke();
        }
      } else if (!prefersReducedMotion && themeId === 'emerald-obsidian') {
        // Flowing emerald aurora curtain waves
        for (let w = 0; w < 2; w++) {
          ctx.beginPath();
          const baseY = height * (0.28 + w * 0.36);
          for (let x = 0; x <= width; x += 28) {
            const y =
              baseY +
              Math.sin(x * 0.004 + now * 0.00055 + w * 2.1) * 42 +
              Math.cos(x * 0.002 - now * 0.0004) * 20;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = `rgba(${accentRgb}, ${w === 0 ? 0.08 : 0.055})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      } else if (!prefersReducedMotion && themeId === 'bronze-obsidian') {
        // Sweeping elliptical astrolabe orbital rings
        const cx = width * 0.5;
        const cy = height * 0.42;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(now * 0.00008);
        for (let ring = 1; ring <= 2; ring++) {
          ctx.beginPath();
          ctx.ellipse(
            0,
            0,
            Math.min(width * 0.44, 340 * ring),
            Math.min(height * 0.36, 175 * ring),
            ring * 0.35,
            0,
            Math.PI * 2,
          );
          ctx.strokeStyle = `rgba(${accentRgb}, 0.06)`;
          ctx.lineWidth = 0.85;
          ctx.setLineDash([6, 10]);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Cursor radial ambient spotlight
      if (smoothPointer.x > -500 && !prefersReducedMotion) {
        const spot = ctx.createRadialGradient(
          smoothPointer.x,
          smoothPointer.y,
          0,
          smoothPointer.x,
          smoothPointer.y,
          290,
        );
        spot.addColorStop(0, `rgba(${accentRgb}, 0.075)`);
        spot.addColorStop(0.5, 'rgba(255, 255, 255, 0.02)');
        spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = spot;
        ctx.fillRect(smoothPointer.x - 290, smoothPointer.y - 290, 580, 580);
      }

      // Click shockwaves per theme
      for (let pIdx = pulses.length - 1; pIdx >= 0; pIdx--) {
        const pulse = pulses[pIdx];
        pulse.radius += 5.8;
        pulse.alpha *= 0.94;
        if (pulse.radius > pulse.maxRadius || pulse.alpha < 0.02) {
          pulses.splice(pIdx, 1);
          continue;
        }

        if (themeId === 'silver-black') {
          // Double sonar square/circle lock ring
          ctx.beginPath();
          ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${accentLightRgb}, ${pulse.alpha * 0.5})`;
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(pulse.x, pulse.y, pulse.radius * 0.68, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${accentRgb}, ${pulse.alpha * 0.32})`;
          ctx.stroke();
        } else if (themeId === 'emerald-obsidian') {
          // Organic triple ripple wave
          for (let r = 0; r < 2; r++) {
            const rad = Math.max(2, pulse.radius - r * 22);
            ctx.beginPath();
            ctx.arc(pulse.x, pulse.y, rad, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(${accentRgb}, ${pulse.alpha * (0.48 - r * 0.16)})`;
            ctx.lineWidth = 1.1;
            ctx.stroke();
          }
        } else if (themeId === 'bronze-obsidian') {
          // Astrolabe radiating sunburst rays
          ctx.save();
          ctx.translate(pulse.x, pulse.y);
          ctx.strokeStyle = `rgba(${accentRgb}, ${pulse.alpha * 0.45})`;
          ctx.lineWidth = 0.9;
          for (let ray = 0; ray < 8; ray++) {
            const ang = (Math.PI * 2 * ray) / 8 + pulse.radius * 0.008;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * (pulse.radius * 0.6), Math.sin(ang) * (pulse.radius * 0.6));
            ctx.lineTo(Math.cos(ang) * pulse.radius, Math.sin(ang) * pulse.radius);
            ctx.stroke();
          }
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${accentRgb}, ${pulse.alpha * 0.45})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!prefersReducedMotion) {
          if (themeId === 'emerald-obsidian') {
            // Upward drifting glowing noor embers with gentle sway
            n.vx = Math.sin(now * 0.001 + n.phase) * 0.22;
            n.vy = -0.34 - (n.r * 0.08);
          } else if (themeId === 'bronze-obsidian') {
            // Curved swirling orbit drift
            n.orbitAngle += n.orbitSpeed;
            n.vx += (Math.cos(n.orbitAngle) * 0.32 - n.vx) * 0.02;
            n.vy += (Math.sin(n.orbitAngle) * 0.24 - n.vy) * 0.02;
          } else {
            // Gold / Silver steady cosmic drift easing
            n.vx += (n.baseVx - n.vx) * 0.02;
            n.vy += (n.baseVy - n.vy) * 0.02;
          }

          if (smoothPointer.x > -500) {
            const dx = smoothPointer.x - n.x;
            const dy = smoothPointer.y - n.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 220 && dist > 1) {
              const nx = dx / dist;
              const ny = dy / dist;
              if (dist < 68) {
                const repel = ((68 - dist) / 68) * 0.22;
                n.vx -= nx * repel;
                n.vy -= ny * repel;
              } else {
                const pull = ((220 - dist) / 220) * 0.032;
                n.vx += nx * pull - ny * pull * 0.65;
                n.vy += ny * pull + nx * pull * 0.65;
              }
            }
          }

          for (let pIdx = 0; pIdx < pulses.length; pIdx++) {
            const pulse = pulses[pIdx];
            const rdx = n.x - pulse.x;
            const rdy = n.y - pulse.y;
            const rdist = Math.hypot(rdx, rdy) || 1;
            if (Math.abs(rdist - pulse.radius) < 26) {
              const force = 0.28 * pulse.alpha;
              n.vx += (rdx / rdist) * force;
              n.vy += (rdy / rdist) * force;
            }
          }

          n.x += n.vx;
          n.y += n.vy;
          if (themeId === 'emerald-obsidian') {
            if (n.y < -8) {
              n.y = height + 8;
              n.x = Math.random() * width;
            }
            if (n.x < 0) n.x = width;
            if (n.x > width) n.x = 0;
          } else {
            if (n.x < 0 || n.x > width) {
              n.vx *= -1;
              n.baseVx *= -1;
              n.x = Math.max(0, Math.min(width, n.x));
            }
            if (n.y < 0 || n.y > height) {
              n.vy *= -1;
              n.baseVy *= -1;
              n.y = Math.max(0, Math.min(height, n.y));
            }
          }
        }

        // Constellation / geometric lattice lines
        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j];
          const dx = n.x - m.x;
          const dy = n.y - m.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 155) {
            const alpha = (1 - dist / 155) * 0.14;
            ctx.strokeStyle =
              n.accent || m.accent
                ? `rgba(${accentRgb}, ${alpha * 1.2})`
                : `rgba(255, 255, 255, ${alpha})`;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            if (themeId === 'silver-black') {
              // Crisp orthogonal L-step circuit line for silver-black
              ctx.moveTo(n.x, n.y);
              ctx.lineTo(m.x, n.y);
              ctx.lineTo(m.x, m.y);
            } else {
              ctx.moveTo(n.x, n.y);
              ctx.lineTo(m.x, m.y);
            }
            ctx.stroke();
          }
        }

        // Interactive pointer tether
        const pdx = n.x - smoothPointer.x;
        const pdy = n.y - smoothPointer.y;
        const pdist = Math.hypot(pdx, pdy);
        if (pdist < 195) {
          const alpha = (1 - pdist / 195) * 0.34;
          ctx.strokeStyle = `rgba(${accentRgb}, ${alpha})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(smoothPointer.x, smoothPointer.y);
          ctx.stroke();
        }

        if (themeId === 'silver-black') {
          // Crisp diamond platinum node
          ctx.save();
          ctx.translate(n.x, n.y);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = n.accent ? `rgba(${accentLightRgb}, 0.75)` : 'rgba(255, 255, 255, 0.4)';
          const s = n.r * 1.5;
          ctx.fillRect(-s / 2, -s / 2, s, s);
          ctx.restore();
        } else {
          ctx.fillStyle = n.accent ? `rgba(${accentRgb}, 0.65)` : 'rgba(255, 255, 255, 0.38)';
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!prefersReducedMotion) {
        animId = window.requestAnimationFrame(drawFrame);
      }
    };

    animId = window.requestAnimationFrame(drawFrame);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('mouseleave', onPointerLeave);
    };
  }, [prefersReducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-90"
    />
  );
}
