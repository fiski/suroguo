/**
 * The staff portal is read on an old CRT: the page sits inside a tube (`.crt-tube`) whose notched
 * frame is drawn bent with the glass (barrel curvature) into an SVG, measured from the HUD's own
 * boxes. Scanlines, roll, flicker, grain and glass are overlays on top, each a static layer or a
 * compositor-only animation, so idling and scrolling never re-run a full-screen filter. Big moments
 * call `hit()`: screen shake, a red/blue split (an SVG filter, only while the hit lasts) and a flash.
 *
 * Everything decorative stops under reduced motion, and the "CRT" switch in the portal header
 * turns the whole effect off (remembered in localStorage when it is available).
 */
import { CRT_KEY, bendPoint, bentOutline, decay, hudDate, hudTime, meterCells, type Box, type Radii } from '../lib/crt';
import type { Level } from '../lib/levels';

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
const hud = crt?.querySelector<HTMLElement>('.crt-hud') ?? null;
const frameArt = crt?.querySelector<SVGSVGElement>('.crt-frame') ?? null;

// Safari draws HTML through SVG filters unreliably; its hits split the text with coloured ghosts instead.
const ua = navigator.userAgent;
const canFilter = !/^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(ua);

let on = readPref();
let booting = false;
let afterBootQueue: (() => void)[] = [];

function readPref(): boolean {
  try {
    return localStorage.getItem(CRT_KEY) !== 'off';
  } catch {
    return true;
  }
}

function writePref(value: boolean): void {
  try {
    localStorage.setItem(CRT_KEY, value ? 'on' : 'off');
  } catch {
    /* storage blocked: the switch still works for this page */
  }
}

/** True when the tube effects are running (switch on, motion allowed). */
export function crtActive(): boolean {
  return Boolean(crt && on && !reduced);
}

// ---- curvature: the frame and cells drawn bent with the glass ----

/** Border box of `el` in the tube's coordinates, from layout offsets (blind to the shake and power-on transforms). */
function boxIn(el: HTMLElement, root: HTMLElement): Box {
  let x = 0;
  let y = 0;
  for (let n: HTMLElement | null = el; n && n !== root; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

/** Corner radii of `el`, shrunk by `by` (to follow the middle of its border). */
function radiiOf(el: HTMLElement, by = 0): Radii {
  const cs = getComputedStyle(el);
  const r = (v: string) => Math.max(0, (parseFloat(v) || 0) - by);
  return [r(cs.borderTopLeftRadius), r(cs.borderTopRightRadius), r(cs.borderBottomRightRadius), r(cs.borderBottomLeftRadius)];
}

const inset = (b: Box, by: number, bottom = by): Box => ({ x: b.x + by, y: b.y + by, w: b.w - by * 2, h: b.h - by - bottom });

function drawFrame(): void {
  frameRaf = 0;
  if (!tube || !hud || !frameArt) return;
  const W = tube.clientWidth;
  const H = tube.clientHeight;
  const frame = hud.querySelector<HTMLElement>('.hud-frame');
  if (!W || !H || !frame) return;
  const k = on ? CURVE : 0;

  const fw = parseFloat(getComputedStyle(frame).borderTopWidth) || 2;
  let fills = '';
  let lines = '';
  hud.querySelectorAll<HTMLElement>('.hud-cell').forEach((cell) => {
    if (!cell.offsetParent) return; // hidden (the TYPE cell on phones)
    const cs = getComputedStyle(cell);
    const bw = parseFloat(cs.borderTopWidth) || 0;
    const open = (parseFloat(cs.borderBottomWidth) || 0) === 0;
    const b = boxIn(cell, tube);
    fills += `<path class="cell-fill" d="${bentOutline(b, radiiOf(cell), W, H, k)}"/>`;
    lines += `<path stroke-width="${bw}" d="${bentOutline(inset(b, bw / 2, open ? 0 : bw / 2), radiiOf(cell, bw / 2), W, H, k, open)}"/>`;
    // the cell's text rides along with the bend at the cell's centre
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const [bx, by] = bendPoint(cx, cy, W, H, k);
    cell.style.setProperty('--bx', `${(bx - cx).toFixed(1)}px`);
    cell.style.setProperty('--by', `${(by - cy).toFixed(1)}px`);
  });
  const outer = `<path class="glow" stroke-width="${fw}" d="${bentOutline(inset(boxIn(frame, tube), fw / 2), radiiOf(frame, fw / 2), W, H, k)}"/>`;
  frameArt.innerHTML = `${outer}${fills}<g class="glow">${lines}</g>`;
  hud.classList.add('crt-drawn');
}

let frameRaf = 0;
function scheduleFrame(): void {
  if (!frameRaf) frameRaf = window.requestAnimationFrame(drawFrame);
}

// ---- grain: drawn once, the CSS animation moves it ----

function drawNoise(): void {
  const ctx = noise?.getContext('2d');
  if (!noise || !ctx) return;
  const img = ctx.createImageData(noise.width, noise.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = (Math.random() * 256) | 0;
  }
  ctx.putImageData(img, 0, 0);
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
  const useFilter = canFilter && split > 0;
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

/** Power the tube on. The page is served mid power-on (PortalShell), so the picture starts from its first paint. */
function boot(): void {
  if (!crt) return;
  if (!crtActive()) {
    crt.classList.remove('crt-boot');
    return;
  }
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
  tube?.classList.toggle('crt-filters', on && canFilter);
  scheduleFrame();
  document.querySelectorAll<HTMLButtonElement>('[data-crt-toggle]').forEach((b) => {
    b.setAttribute('aria-pressed', String(on));
    b.textContent = on ? 'CRT on' : 'CRT off';
  });
}

function init(): void {
  if (!crt || !tube) return;
  drawNoise();
  apply();
  boot();
  tickClock();
  window.setInterval(tickClock, 1000);

  // Redraw the frame when the tube or a cell changes size (window, fonts, new HUD text).
  const ro = new ResizeObserver(scheduleFrame);
  ro.observe(tube);
  hud?.querySelectorAll('.hud-cell').forEach((cell) => ro.observe(cell));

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
