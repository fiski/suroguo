/**
 * v2 desktop behaviour (window swaps themselves: src/scripts/v2-router.ts):
 *   - while a mouse or pen is over a tile, the press's dot matrix shows through in a soft patch around the pointer
 *     (src/scripts/v2-halo.ts); a press takes over from it. Not under reduced motion, not on the tile already open,
 *     not while a window covers the tiles.
 *   - pressing a tile lights it from the pointer (src/scripts/v2-press.ts) on pointerdown, so the reaction comes
 *     before the click; a keyboard activation lights it from the middle. A plain left click then follows the
 *     link 260 ms after the press (or at once, when the button was held longer);
 *     a second tile click inside that delay replaces the first, and any other link clicked in that time cancels
 *     it. Modifier and middle clicks are left to the browser. The tile for the window already open
 *     (aria-current) does nothing. Under reduced motion a tile opens at once, with no light.
 *   - any other plain click on a link to a desktop page (index rows, header links, X, back, links inside a window)
 *     goes through the router too, and so does the tile's delayed follow. A press or a hover fetches the page early.
 *   - the power-on (html.v2-boot): its class comes off after BOOT_MS, or at once on a window swap or when the page
 *     comes back from the history cache.
 *   - pointing at or focusing a part of the desktop lights the parts that belong to it (src/scripts/v2-links.ts).
 *   - Escape closes the open window by following its X link, unless the key is meant for a form field. A held
 *     key closes once.
 *   - Focus: a window page starts with focus in the window body, so the keyboard lands in the content; back on
 *     /corporate after closing, focus returns to the index row of the window just closed.
 */
import { sectionOf, returnTo } from '../lib/v2';
import { press, clearPress } from './v2-press';
import { haloStart, haloMove, haloEnd, haloClear } from './v2-halo';
import { go, isRoute, prefetch, arrive } from './v2-router';
import './v2-links';
import './recital-panel';

const root = document.documentElement;
const DELAY = 260;
/** How long the power-on (html.v2-boot, Desktop.astro) is given before its class comes off; it plays in 1.2 s. */
export const BOOT_MS = 1600;
if (root.classList.contains('v2-boot')) window.setTimeout(() => root.classList.remove('v2-boot'), BOOT_MS);
// A window swap ends it at once: the router puts in a fresh header and index, which would play it again from the
// start. 'v2:window' fires in the same task as that swap, so the new nodes never see the class.
addEventListener('v2:window', () => root.classList.remove('v2-boot'));
let pending: number | undefined;
let pressed: { tile: Element; at: number } | null = null;

const plain = (e: MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

document.addEventListener('pointerdown', (e) => {
  const tile = (e.target as Element | null)?.closest<HTMLAnchorElement>('a.v2-tile');
  if (!tile || !plain(e) || tile.getAttribute('aria-current') === 'page') return;
  prefetch(tile.href);
  if (root.classList.contains('reduced')) return;
  haloClear();
  press(tile, e.clientX, e.clientY);
  pressed = { tile, at: e.timeStamp };
});

const haloTile = (e: PointerEvent) => {
  if (e.pointerType === 'touch' || root.classList.contains('reduced')) return null;
  const tile = (e.target as Element | null)?.closest<HTMLAnchorElement>('a.v2-tile');
  if (!tile || tile.getAttribute('aria-current') === 'page' || tile.closest('.v2-desktop.is-open')) return null;
  return tile;
};
document.addEventListener('pointerover', (e) => {
  const tile = haloTile(e);
  if (tile && !(pressed?.tile === tile && e.timeStamp - pressed.at < 1000)) haloStart(tile, e.clientX, e.clientY);
});
document.addEventListener('pointermove', (e) => { if (haloTile(e)) haloMove(e.clientX, e.clientY); });
document.addEventListener('pointerout', (e) => {
  const tile = (e.target as Element | null)?.closest('a.v2-tile');
  if (tile && !(e.relatedTarget instanceof Node && tile.contains(e.relatedTarget))) haloEnd();
});
addEventListener('v2:window', haloClear);

// hovering or focusing a desktop link fetches its page, so the click does not wait on the network
const early = (e: Event) => {
  const link = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
  if (link && !link.target && !link.hasAttribute('download')) prefetch(link.href);
};
document.addEventListener('pointerover', early);
document.addEventListener('focusin', early);

const cancel = () => {
  window.clearTimeout(pending);
  pending = undefined;
};

document.addEventListener('click', (e) => {
  const link = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
  const tile = link?.matches('a.v2-tile') ? link : null;
  if (link && !tile) cancel(); // a later ordinary link wins over a tile still waiting
  if (e.defaultPrevented || !plain(e) || !link) return;
  if (link.target || link.hasAttribute('download')) return;
  if (!tile) {
    const url = new URL(link.href);
    // same page with a hash: the browser scrolls to it
    if (!isRoute(url) || (url.pathname === location.pathname && url.search === location.search && url.hash)) return;
    e.preventDefault();
    // the window already open (the Recital bar while the Recital runs): reloading it would lose its state
    const bare = (p: string) => p.replace(/\/+$/, '');
    if (link.getAttribute('aria-current') === 'page' && bare(url.pathname) === bare(location.pathname) && url.search === location.search) return;
    go(url.href);
    return;
  }
  if (tile.getAttribute('aria-current') === 'page') { e.preventDefault(); return; }
  e.preventDefault();
  if (root.classList.contains('reduced')) { go(tile.href, 'push', tile); return; }
  // a click with no press just before it (Enter on a focused tile) lights the tile from its middle; the delay
  // counts from the press, so the time the button was held is not added on top of it
  let wait = DELAY;
  if (pressed?.tile !== tile || e.timeStamp - pressed.at > 1000) { haloClear(); press(tile); }
  else wait = Math.max(0, DELAY - (e.timeStamp - pressed.at));
  pressed = null;
  cancel();
  const href = tile.href;
  pending = window.setTimeout(() => go(href, 'push', tile), wait);
});

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.matches('input, textarea, select') || t.isContentEditable);

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.repeat || e.defaultPrevented || typing(e.target)) return;
  document.querySelector<HTMLAnchorElement>('.v2-window-slot:not(.is-leaving) .v2-close')?.click();
});

// Focus on a page load (the router does it for swaps). preventScroll keeps the body and the page where they are (a
// hash target included). The arrival focus draws no ring (data-arrived, see Window.astro): every window would open
// framed in it otherwise. Tabbing back to the body later shows the ring as usual.
const windowBody = document.querySelector<HTMLElement>('.v2-window-body');
if (windowBody) arrive(windowBody);
else {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  let from: URL | null = null;
  try { from = document.referrer ? new URL(document.referrer) : null; } catch { from = null; }
  if (nav?.type === 'navigate' && from?.origin === location.origin) {
    const sel = returnTo(sectionOf(from.pathname));
    if (sel) document.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true });
  }
}

// Leaving: a tile still waiting must not fire on the way out.
addEventListener('pagehide', cancel);

// Coming back through the history cache: drop the reaction left from before the page was left.
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  cancel();
  clearPress();
  haloClear();
  // left mid power-on: the timer may not have run, and the desktop must not come back half lit
  root.classList.remove('v2-boot');
});
