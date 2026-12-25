/**
 * The v2 tile press: a point of white light where the pointer goes down, two hairlines through it and faint
 * rays to the tile's corners (the converging edges of a wireframe cube), then a dot-matrix field that lights
 * outward from that point and scatters as it dissolves across the tile.
 *
 * One 2D canvas, put into the pressed tile only while the effect runs (about half a second), so the grid
 * carries no extra layer at rest. Under reduced motion nothing is drawn. The hover halo is src/scripts/v2-halo.ts.
 */

const DURATION = 560; // ms, the whole effect
const CORE = 220; // ms, the light point and its hairlines
const SPACING = 6; // CSS px between field dots
const REACH = 340; // ms for the front to cross the tile's longest distance
const LIFE = 240; // ms a dot stays lit after the front passes it
const DRIFT = 5; // CSS px a dot scatters outward while it fades

let canvas: HTMLCanvasElement | null = null;
let raf = 0;

const ease = (x: number) => 1 - (1 - x) ** 3;

export function press(tile: HTMLElement, clientX?: number, clientY?: number) {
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
  const far = Math.max(Math.hypot(px, py), Math.hypot(w - px, py), Math.hypot(px, h - py), Math.hypot(w - px, h - py));
  const xs: number[] = [], ys: number[] = [], ux: number[] = [], uy: number[] = [], at: number[] = [], peak: number[] = [];
  const ox = (px % SPACING) - SPACING; // the grid passes through the press point
  const oy = (py % SPACING) - SPACING;
  for (let y = oy; y < h + SPACING; y += SPACING) {
    for (let x = ox; x < w + SPACING; x += SPACING) {
      const dx = x - px, dy = y - py, d = Math.hypot(dx, dy) || 1;
      const k = d / far; // 0 at the press, 1 at the farthest corner
      if (Math.random() > 0.85 - 0.6 * k) continue; // thins out toward the edges: the dissolve
      xs.push(x); ys.push(y); ux.push(dx / d); uy.push(dy / d);
      at.push(ease(k) * REACH + Math.random() * 70);
      peak.push((1 - 0.65 * k) * (0.55 + 0.45 * Math.random()));
    }
  }
  const n = xs.length;

  const start = performance.now();
  const frame = (now: number) => {
    // a press handled inside a frame gets that frame's rAF timestamp next, which is earlier than `start`: clamp,
    // or the light's radius goes negative and createRadialGradient throws, freezing the effect on its first frame
    const t = Math.max(0, now - start);
    ctx.clearRect(0, 0, w, h);
    if (t >= DURATION) { canvas?.remove(); raf = 0; return; }
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';

    // the light point, its hairlines and the corner rays
    if (t < CORE) {
      const c = 1 - t / CORE;
      ctx.lineWidth = 1 / dpr;
      ctx.globalAlpha = 0.55 * c * c;
      ctx.beginPath();
      ctx.moveTo(0, py + 0.5 / dpr); ctx.lineTo(w, py + 0.5 / dpr);
      ctx.moveTo(px + 0.5 / dpr, 0); ctx.lineTo(px + 0.5 / dpr, h);
      ctx.stroke();
      ctx.globalAlpha = 0.22 * c * c;
      ctx.beginPath();
      ctx.moveTo(px, py); ctx.lineTo(0, 0);
      ctx.moveTo(px, py); ctx.lineTo(w, 0);
      ctx.moveTo(px, py); ctx.lineTo(0, h);
      ctx.moveTo(px, py); ctx.lineTo(w, h);
      ctx.stroke();
      const rad = 3 + 26 * ease(t / CORE);
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, `rgba(255,255,255,${0.95 * c})`);
      g.addColorStop(0.25, `rgba(255,255,255,${0.35 * c})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      ctx.fillStyle = '#fff';
    }

    // the field: each dot flashes as the front passes, then fades while drifting outward
    const s = 1 / dpr < 0.75 ? 1 : 1.25; // a dot is one device pixel at 2x, a hair more at 1x
    for (let i = 0; i < n; i++) {
      const age = t - at[i];
      if (age < 0 || age > LIFE) continue;
      const f = age / LIFE;
      ctx.globalAlpha = peak[i] * (age < 30 ? age / 30 : 1 - ease((age - 30) / (LIFE - 30)));
      const drift = DRIFT * ease(f);
      ctx.fillRect(xs[i] + ux[i] * drift, ys[i] + uy[i] * drift, s, s);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  };
  frame(start); // the light is on in the same frame as the press
}

/** Drops a press still running (a page restored from the history cache). */
export function clearPress() {
  cancelAnimationFrame(raf);
  raf = 0;
  canvas?.remove();
}
