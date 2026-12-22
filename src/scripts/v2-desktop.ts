/**
 * v2 desktop behaviour:
 *   - a plain left click on a tile flashes it (blink plus cyan scan sweep), then follows the link after 300 ms;
 *     a second tile click inside that delay replaces the first, and any other link clicked in that time cancels
 *     it. Modifier and middle clicks, and reduced motion, are left to the browser. The tile for the window
 *     already open (aria-current) does nothing.
 *   - Escape closes the open window by following its X link, unless the key is meant for a form field. A held
 *     key closes once.
 *   - Focus: a window page starts with focus in the window body, so the keyboard lands in the content; back on
 *     /v2 after closing, focus returns to the index row of the window just closed.
 */
import { INDEX, sectionOf } from '../lib/v2';

const root = document.documentElement;
const DELAY = 300;
let pending: number | undefined;

const cancel = () => {
  window.clearTimeout(pending);
  pending = undefined;
};

document.addEventListener('click', (e) => {
  const link = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
  const tile = link?.matches('a.v2-tile') ? link : null;
  if (link && !tile) cancel(); // a later ordinary link wins over a tile still waiting
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (!tile) return;
  if (tile.getAttribute('aria-current') === 'page') { e.preventDefault(); return; }
  if (root.classList.contains('reduced')) return;
  e.preventDefault();
  document.querySelectorAll('.v2-tile.active').forEach((t) => t.classList.remove('active'));
  tile.classList.remove('hit');
  void tile.offsetWidth; // restart the animation
  tile.classList.add('hit', 'active');
  cancel();
  const href = tile.href;
  pending = window.setTimeout(() => location.assign(href), DELAY);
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
  document.querySelectorAll('.v2-tile.hit, .v2-tile.active').forEach((t) => t.classList.remove('hit', 'active'));
});
