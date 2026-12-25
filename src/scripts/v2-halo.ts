/**
 * The v2 tile hover: while the pointer is over a tile, the dot matrix of the press (src/scripts/v2-press.ts) shows
 * through around it, a soft patch that follows the pointer. The dots sit on a grid fixed to the tile, so moving the
 * pointer reveals them rather than dragging them along; the patch thins out to single dots at its edge, the dots
 * shimmer faintly and lean a little away from the pointer. It grows in on entry and fades out on leave.
 *
 * One 2D canvas, put into the hovered tile only while the halo is up; the frame loop runs only then. Under reduced
 * motion nothing is drawn (the caller checks).
 */

const SPACING = 6; // CSS px between dots, as in the press
const RADIUS = 110; // CSS px, the patch around the pointer
const PEAK = 0.5; // brightest a dot gets, at the pointer
const LEAN = 2; // CSS px a dot near the pointer leans away from it
const IN = 260; // ms to grow in
const OUT = 220; // ms to fade out
const FOLLOW = 0.3; // share of the way the patch closes on the pointer per frame

let canvas: HTMLCanvasElement | null = null;
let raf = 0;
let tile: HTMLElement | null = null;
let rect: DOMRect | null = null;
let tx = 0, ty = 0; // the pointer, in tile px
let x = 0, y = 0; // the patch centre, easing after the pointer
let level = 0; // 0 gone, 1 fully up
let leaving = false;
let last = 0;
// per-dot noise, keyed by grid cell: a threshold for the stipple edge and a shimmer phase
let cols = 0;
let noise: Float32Array = new Float32Array(0);

const local = (clientX: number, clientY: number) => {
  if (!tile) return;
  rect = tile.getBoundingClientRect();
  tx = clientX - rect.left;
  ty = clientY - rect.top;
};

export function haloStart(el: HTMLElement, clientX: number, clientY: number) {
  if (tile !== el) {
    haloClear();
    tile = el;
    local(clientX, clientY);
    if (!rect || !rect.width || !rect.height) { tile = null; return; }
    x = tx; y = ty; level = 0;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'v2-press';
      canvas.setAttribute('aria-hidden', 'true');
    }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    canvas.style.opacity = '';
    el.appendChild(canvas);
    cols = Math.ceil(rect.width / SPACING) + 1;
    const rows = Math.ceil(rect.height / SPACING) + 1;
    noise = new Float32Array(cols * rows * 2);
    for (let i = 0; i < noise.length; i++) noise[i] = Math.random();
  } else {
    local(clientX, clientY);
  }
  leaving = false;
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
}

export function haloMove(clientX: number, clientY: number) {
  if (tile && !leaving) local(clientX, clientY);
}

/** Fades the halo out. */
export function haloEnd() {
  if (tile) leaving = true;
}

/** Drops the halo at once (a press takes over, a window opens, a page restored from the history cache). */
export function haloClear() {
  cancelAnimationFrame(raf);
  raf = 0;
  canvas?.remove();
  tile = null;
  rect = null;
  leaving = false;
}

function frame(now: number) {
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx || !rect || !tile?.isConnected) { haloClear(); return; }
  const dt = Math.min(64, Math.max(0, now - last));
  last = now;
  level = leaving ? level - dt / OUT : Math.min(1, level + dt / IN);
  if (leaving && level <= 0) { haloClear(); return; }
  const k = 1 - (1 - FOLLOW) ** (dt / 16.7); // the same follow at any frame rate
  x += (tx - x) * k;
  y += (ty - y) * k;

  const dpr = canvas.width / rect.width;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);
  ctx.fillStyle = '#fff';
  const grow = 1 - (1 - level) ** 3;
  const R = RADIUS * (0.55 + 0.45 * grow);
  const s = 1 / dpr < 0.75 ? 1 : 1.25; // as the press: one CSS px at 2x, a hair more at 1x
  const c0 = Math.max(0, Math.floor((x - R) / SPACING)), c1 = Math.min(cols - 1, Math.ceil((x + R) / SPACING));
  const r0 = Math.max(0, Math.floor((y - R) / SPACING)), r1 = Math.ceil((y + R) / SPACING);
  const rows = noise.length / 2 / cols;
  const t = now * 0.0035;
  for (let r = r0; r <= Math.min(rows - 1, r1); r++) {
    for (let c = c0; c <= c1; c++) {
      const px = c * SPACING, py = r * SPACING;
      const dx = px - x, dy = py - y;
      const d = Math.hypot(dx, dy) / R;
      if (d >= 1) continue;
      const i = (r * cols + c) * 2;
      const fall = 1 - d;
      if (noise[i] > fall * 1.6) continue; // the stipple: sparser toward the edge
      const shimmer = 0.7 + 0.3 * Math.sin(t + noise[i + 1] * 6.283);
      ctx.globalAlpha = PEAK * grow * fall * fall * shimmer;
      const lean = (LEAN * fall) / (d * R || 1);
      ctx.fillRect(px + dx * lean, py + dy * lean, s, s);
    }
  }
  ctx.globalAlpha = 1;
  raf = requestAnimationFrame(frame);
}
