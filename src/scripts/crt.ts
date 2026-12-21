/**
 * The staff portal is read on an old CRT: the page sits inside a tube (`.crt-tube`) that an SVG
 * filter bends (barrel curvature), blooms and, on hits, splits into red and blue. Scanlines,
 * mask, roll, flicker, noise and glass are plain overlays on top. Big moments call `hit()`:
 * screen shake, chromatic split and a flash, all falling away fast.
 *
 * Everything decorative stops under reduced motion, and the "CRT" switch in the portal header
 * turns the whole effect off (remembered in localStorage when it is available).
 */
import { barrelMap, decay, hudDate, hudTime, meterCells } from '../lib/crt';
import type { Level } from '../lib/levels';

const KEY = 'suroguo-crt';
const BOOT_MS = 700;
const LEAVE_MS = 280;
const CURVE = 0.022;

const root = document.documentElement;
const reduced = root.classList.contains('reduced');
const crt = document.querySelector<HTMLElement>('[data-crt]');
const tube = crt?.querySelector<HTMLElement>('.crt-tube') ?? null;
const scroller = crt?.querySelector<HTMLElement>('.crt-scroll') ?? null;
const flash = crt?.querySelector<HTMLElement>('.crt-flash') ?? null;
const noise = crt?.querySelector<HTMLCanvasElement>('.crt-noise') ?? null;

// Safari draws HTML through SVG displacement filters unreliably; it keeps everything but the bend.
const ua = navigator.userAgent;
const canBend = !/^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(ua);

let on = readPref();
let booting = false;
let afterBootQueue: (() => void)[] = [];

function readPref(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

function writePref(value: boolean): void {
  try {
    localStorage.setItem(KEY, value ? 'on' : 'off');
  } catch {
    /* storage blocked: the switch still works for this page */
  }
}

/** True when the tube effects are running (switch on, motion allowed). */
export function crtActive(): boolean {
  return Boolean(crt && on && !reduced);
}

// ---- curvature ----

let mapW = 0;
let mapH = 0;
function buildMap(): void {
  if (!tube || !canBend) return;
  const w = tube.clientWidth;
  const h = tube.clientHeight;
  if (!w || !h || (w === mapW && h === mapH)) return;
  mapW = w;
  mapH = h;
  const m = barrelMap(Math.ceil(w / 2), Math.ceil(h / 2), CURVE, w, h);
  const canvas = document.createElement('canvas');
  canvas.width = m.width;
  canvas.height = m.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.putImageData(new ImageData(m.data, m.width, m.height), 0, 0);
  const url = canvas.toDataURL('image/png');
  document.querySelectorAll<SVGFEImageElement>('.crt-map').forEach((img) => {
    img.setAttribute('href', url);
    img.setAttribute('width', String(w));
    img.setAttribute('height', String(h));
  });
  document.querySelectorAll<SVGFEDisplacementMapElement>('.crt-bendmap').forEach((d) => d.setAttribute('scale', String(m.scale)));
}

// ---- noise ----

let noiseTimer = 0;
function drawNoise(): void {
  if (!noise) return;
  const ctx = noise.getContext('2d');
  if (!ctx) return;
  const img = ctx.createImageData(noise.width, noise.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
function runNoise(): void {
  window.clearInterval(noiseTimer);
  if (!crtActive()) return;
  drawNoise();
  noiseTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') drawNoise();
  }, 70);
}

// ---- hits ----

export interface Hit {
  /** peak shake in px */
  shake?: number;
  /** peak red/blue split in px */
  split?: number;
  /** peak white flash, 0..1 */
  flash?: number;
  ms?: number;
}

let hitRaf = 0;
export function hit({ shake = 8, split = 6, flash: flashPeak = 0, ms = 450 }: Hit = {}): void {
  if (!tube || !crtActive()) return;
  window.cancelAnimationFrame(hitRaf);
  const offsets = [...document.querySelectorAll<SVGFEOffsetElement>('.crt-ab')];
  const useFilter = canBend && split > 0;
  if (useFilter) tube.classList.add('crt-hitting');
  const start = performance.now();
  const step = (now: number) => {
    const t = (now - start) / ms;
    const d = decay(t);
    const s = shake * d;
    tube.style.translate = `${((Math.random() * 2 - 1) * s).toFixed(2)}px ${((Math.random() * 2 - 1) * s * 0.6).toFixed(2)}px`;
    tube.style.rotate = `${((Math.random() * 2 - 1) * s * 0.018).toFixed(3)}deg`;
    const sp = split * d;
    tube.style.setProperty('--split', sp.toFixed(2));
    for (const o of offsets) o.setAttribute('dx', (Number(o.dataset.dir) * sp).toFixed(2));
    if (flash) flash.style.opacity = (flashPeak * d).toFixed(3);
    if (t < 1) {
      hitRaf = window.requestAnimationFrame(step);
    } else {
      tube.style.translate = '';
      tube.style.rotate = '';
      tube.style.setProperty('--split', '0');
      tube.classList.remove('crt-hitting');
      if (flash) flash.style.opacity = '';
    }
  };
  hitRaf = window.requestAnimationFrame(step);
}

/** Run `fn` once the power-on is over (right away if there is none). */
export function afterBoot(fn: () => void): void {
  if (booting) afterBootQueue.push(fn);
  else fn();
}

function boot(): void {
  if (!crt || !crtActive()) return;
  booting = true;
  crt.classList.remove('crt-leave');
  crt.classList.add('crt-boot');
  window.setTimeout(() => {
    crt.classList.remove('crt-boot');
    booting = false;
    const queue = afterBootQueue;
    afterBootQueue = [];
    queue.forEach((fn) => fn());
  }, BOOT_MS);
}

/** Switch the tube off, then go to `href`. */
export function leave(href: string): void {
  if (!crt || !crtActive()) {
    location.href = href;
    return;
  }
  crt.classList.add('crt-leave');
  window.setTimeout(() => (location.href = href), LEAVE_MS);
}

// ---- HUD ----

export interface HudFields {
  target?: string;
  type?: string;
  level?: Level | null;
}

export function setHud({ target, type, level }: HudFields): void {
  if (!crt) return;
  const set = (name: string, text: string) => crt.querySelectorAll(`[data-hud=${name}]`).forEach((el) => (el.textContent = text));
  if (target !== undefined) set('target', target);
  if (type !== undefined) set('type', type);
  if (level !== undefined) {
    set('level', level ?? 'None');
    const lit = meterCells(level);
    crt.querySelectorAll('.meter i').forEach((cell, i) => cell.classList.toggle('lit', i < lit));
    crt.querySelector('.meter')?.classList.toggle('empty', lit === 0);
  }
}

function tickClock(): void {
  const now = new Date();
  crt?.querySelectorAll('[data-hud=date]').forEach((el) => (el.textContent = hudDate(now)));
  crt?.querySelectorAll('[data-hud=time]').forEach((el) => (el.textContent = hudTime(now)));
}

// ---- switch ----

function apply(): void {
  if (!crt) return;
  crt.classList.toggle('crt-on', on);
  crt.classList.toggle('crt-still', on && reduced);
  tube?.classList.toggle('crt-bend', on && canBend);
  if (on) buildMap();
  runNoise();
  document.querySelectorAll<HTMLButtonElement>('[data-crt-toggle]').forEach((b) => {
    b.setAttribute('aria-pressed', String(on));
    b.textContent = on ? 'CRT on' : 'CRT off';
  });
}

function init(): void {
  if (!crt || !tube) return;
  apply();
  boot();
  tickClock();
  window.setInterval(tickClock, 1000);

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(buildMap, 150);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-crt-toggle]').forEach((b) =>
    b.addEventListener('click', () => {
      on = !on;
      writePref(on);
      apply();
      if (on) hit({ shake: 3, split: 5, flash: 0.25, ms: 380 });
    }),
  );

  // Links inside the portal switch the tube off on the way out.
  document.addEventListener('click', (event) => {
    if (!crtActive() || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const a = (event.target as Element | null)?.closest?.('a');
    if (!a || a.target || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith('/portal')) return;
    if (url.pathname === location.pathname && url.search === location.search) return; // same page, hash only
    event.preventDefault();
    leave(url.href);
  });

  // Coming back through history: the page may be restored mid switch-off.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) boot();
  });

  // Keyboard scrolling works inside the tube from the start.
  if (scroller && (!document.activeElement || document.activeElement === document.body)) scroller.focus({ preventScroll: true });
}

init();
