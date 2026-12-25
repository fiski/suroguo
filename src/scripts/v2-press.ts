/**
 * The v2 tile press: a point of white light where the pointer goes down, two hairlines through it and faint
 * rays to the tile's corners (the converging edges of a wireframe cube), then a dot-matrix field that lights
 * outward from that point and scatters as it dissolves across the tile.
 *
 * The hover is the same field, quieter: no light point or corner rays, only faint hairlines through the point
 * where the pointer came in, and a thinner, dimmer field washing across the tile from there.
 *
 * Each look has one 2D canvas, put into its tile only while the effect runs (half a second or so), so the grid
 * carries no extra layer at rest. Under reduced motion nothing is drawn (the callers check).
 */

interface Look {
  duration: number; // ms, the whole effect
  core: number; // ms the hairlines (and, with glow, the light point and rays) last
  lines: number; // peak alpha of the hairlines
  glow: boolean; // the light point and the corner rays
  spacing: number; // CSS px between field dots
  keep: number; // share of dots kept at the press point ...
  thin: number; // ... minus this much at the farthest corner
  peak: number; // brightest a dot gets
  reach: number; // ms for the front to cross the tile's longest distance
  jitter: number; // ms of random lag on each dot
  life: number; // ms a dot stays lit after the front passes it
  drift: number; // CSS px a dot scatters outward while it fades
}

const PRESS: Look = {
  duration: 560, core: 220, lines: 0.55, glow: true,
  spacing: 6, keep: 0.85, thin: 0.6, peak: 1, reach: 340, jitter: 70, life: 240, drift: 5,
};

const HOVER: Look = {
  duration: 760, core: 320, lines: 0.16, glow: false,
  spacing: 6, keep: 0.42, thin: 0.36, peak: 0.42, reach: 460, jitter: 90, life: 280, drift: 3,
};

const ease = (x: number) => 1 - (1 - x) ** 3;

function effect(look: Look) {
  let canvas: HTMLCanvasElement | null = null;
  let raf = 0;

  const clear = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    canvas?.remove();
  };

  const run = (tile: HTMLElement, clientX?: number, clientY?: number) => {
    const r = tile.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const w = r.width, h = r.height;
    const px = clientX === undefined ? w / 2 : Math.min(w, Math.max(0, clientX - r.left));
    const py = clientY === undefined ? h / 2 : Math.min(h, Math.max(0, clientY - r.top));

    cancelAnimationFrame(raf);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'v2-press';
      canvas.setAttribute('aria-hidden', 'true');
    }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    tile.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // the field: a jittered subset of a dot grid, each with the time the front reaches it; denser near the press
    const { spacing, reach, life, drift: DRIFT } = look;
    const far = Math.max(Math.hypot(px, py), Math.hypot(w - px, py), Math.hypot(px, h - py), Math.hypot(w - px, h - py));
    const xs: number[] = [], ys: number[] = [], ux: number[] = [], uy: number[] = [], at: number[] = [], peak: number[] = [];
    const ox = (px % spacing) - spacing; // the grid passes through the press point
    const oy = (py % spacing) - spacing;
    for (let y = oy; y < h + spacing; y += spacing) {
      for (let x = ox; x < w + spacing; x += spacing) {
        const dx = x - px, dy = y - py, d = Math.hypot(dx, dy) || 1;
        const k = d / far; // 0 at the press, 1 at the farthest corner
        if (Math.random() > look.keep - look.thin * k) continue; // thins out toward the edges: the dissolve
        xs.push(x); ys.push(y); ux.push(dx / d); uy.push(dy / d);
        at.push(ease(k) * reach + Math.random() * look.jitter);
        peak.push(look.peak * (1 - 0.65 * k) * (0.55 + 0.45 * Math.random()));
      }
    }
    const n = xs.length;

    const start = performance.now();
    const frame = (now: number) => {
      // a press handled inside a frame gets that frame's rAF timestamp next, which is earlier than `start`: clamp,
      // or the light's radius goes negative and createRadialGradient throws, freezing the effect on its first frame
      const t = Math.max(0, now - start);
      ctx.clearRect(0, 0, w, h);
      if (t >= look.duration) { canvas?.remove(); raf = 0; return; }
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#fff';

      // the hairlines through the point, and for a press the corner rays and the light point
      if (t < look.core) {
        const c = 1 - t / look.core;
        ctx.lineWidth = 1 / dpr;
        ctx.globalAlpha = look.lines * c * c;
        ctx.beginPath();
        ctx.moveTo(0, py + 0.5 / dpr); ctx.lineTo(w, py + 0.5 / dpr);
        ctx.moveTo(px + 0.5 / dpr, 0); ctx.lineTo(px + 0.5 / dpr, h);
        ctx.stroke();
        if (look.glow) {
          ctx.globalAlpha = 0.22 * c * c;
          ctx.beginPath();
          ctx.moveTo(px, py); ctx.lineTo(0, 0);
          ctx.moveTo(px, py); ctx.lineTo(w, 0);
          ctx.moveTo(px, py); ctx.lineTo(0, h);
          ctx.moveTo(px, py); ctx.lineTo(w, h);
          ctx.stroke();
          const rad = 3 + 26 * ease(t / look.core);
          const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
          g.addColorStop(0, `rgba(255,255,255,${0.95 * c})`);
          g.addColorStop(0.25, `rgba(255,255,255,${0.35 * c})`);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = 1;
          ctx.fillStyle = g;
          ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
          ctx.fillStyle = '#fff';
        }
      }

      // the field: each dot flashes as the front passes, then fades while drifting outward
      const s = 1 / dpr < 0.75 ? 1 : 1.25; // a dot is one device pixel at 2x, a hair more at 1x
      for (let i = 0; i < n; i++) {
        const age = t - at[i];
        if (age < 0 || age > life) continue;
        const f = age / life;
        ctx.globalAlpha = peak[i] * (age < 30 ? age / 30 : 1 - ease((age - 30) / (life - 30)));
        const drift = DRIFT * ease(f);
        ctx.fillRect(xs[i] + ux[i] * drift, ys[i] + uy[i] * drift, s, s);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    frame(start); // the light is on in the same frame as the press
  };

  return { run, clear };
}

const pressFx = effect(PRESS);
const hoverFx = effect(HOVER);

/** Lights a pressed tile from the pointer, or from its middle with no point given. Ends a hover still running. */
export function press(tile: HTMLElement, clientX?: number, clientY?: number) {
  hoverFx.clear();
  pressFx.run(tile, clientX, clientY);
}

/** Washes a faint field across a tile from where the pointer came in. */
export const hover = hoverFx.run;

/** Drops a press or hover still running (a page restored from the history cache). */
export function clearPress() {
  pressFx.clear();
  hoverFx.clear();
}
