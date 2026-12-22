/**
 * v2 desktop behaviour:
 *   - pressing a tile lights it from the pointer (src/scripts/v2-press.ts) on pointerdown, so the reaction comes
 *     before the click; a keyboard activation lights it from the middle. A plain left click then follows the
 *     link 260 ms after the press (or at once, when the button was held longer);
 *     a second tile click inside that delay replaces the first, and any other link clicked in that time cancels
 *     it. Modifier and middle clicks, and reduced motion, are left to the browser. The tile for the window
 *     already open (aria-current) does nothing.
 *   - Escape closes the open window by following its X link, unless the key is meant for a form field. A held
 *     key closes once.
 *   - Focus: a window page starts with focus in the window body, so the keyboard lands in the content; back on
 *     /v2 after closing, focus returns to the index row of the window just closed.
 */
import { INDEX, sectionOf } from '../lib/v2';
import { press, clearPress } from './v2-press';

const root = document.documentElement;
const DELAY = 260;
let pending: number | undefined;
let pressed: { tile: Element; at: number } | null = null;

const plain = (e: MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

document.addEventListener('pointerdown', (e) => {
  const tile = (e.target as Element | null)?.closest<HTMLElement>('a.v2-tile');
  if (!tile || !plain(e) || tile.getAttribute('aria-current') === 'page' || root.classList.contains('reduced')) return;
  press(tile, e.clientX, e.clientY);
  pressed = { tile, at: e.timeStamp };
});

const cancel = () => {
  window.clearTimeout(pending);
  pending = undefined;
};

document.addEventListener('click', (e) => {
  const link = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
  const tile = link?.matches('a.v2-tile') ? link : null;
  if (link && !tile) cancel(); // a later ordinary link wins over a tile still waiting
  if (e.defaultPrevented || !plain(e)) return;
  if (!tile) return;
  if (tile.getAttribute('aria-current') === 'page') { e.preventDefault(); return; }
  if (root.classList.contains('reduced')) return;
  e.preventDefault();
  // a click with no press just before it (Enter on a focused tile) lights the tile from its middle; the delay
  // counts from the press, so the time the button was held is not added on top of it
  let wait = DELAY;
  if (pressed?.tile !== tile || e.timeStamp - pressed.at > 1000) press(tile);
  else wait = Math.max(0, DELAY - (e.timeStamp - pressed.at));
  pressed = null;
  cancel();
  const href = tile.href;
  pending = window.setTimeout(() => location.assign(href), wait);
});

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.matches('input, textarea, select') || t.isContentEditable);

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.repeat || e.defaultPrevented || typing(e.target)) return;
  document.querySelector<HTMLAnchorElement>('.v2-close')?.click();
});

// Focus on arrival. preventScroll keeps the body and the page where they are (a hash target included). The
// arrival focus draws no ring (data-arrived, see Window.astro): every window would open framed in it otherwise.
// Tabbing back to the body later shows the ring as usual.
const windowBody = document.querySelector<HTMLElement>('.v2-window-body');
if (windowBody) {
  windowBody.dataset.arrived = '';
  const settle = () => {
    if (!document.hasFocus()) return; // the tab or the app lost focus; the body still holds it
    delete windowBody.dataset.arrived;
    windowBody.removeEventListener('blur', settle);
  };
  windowBody.addEventListener('blur', settle);
  windowBody.focus({ preventScroll: true });
} else {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  let from: URL | null = null;
  try { from = document.referrer ? new URL(document.referrer) : null; } catch { from = null; }
  if (nav?.type === 'navigate' && from?.origin === location.origin) {
    const key = sectionOf(from.pathname);
    const row = INDEX.find((r) => r.key === key);
    if (row) document.querySelector<HTMLElement>(`.v2-index a[href="${row.href}"]`)?.focus({ preventScroll: true });
  }
}

// Leaving: a tile still waiting must not fire on the way out.
addEventListener('pagehide', cancel);

// Coming back through the history cache: drop the reaction left from before the page was left.
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  cancel();
  clearPress();
});
