/**
 * v2 desktop behaviour:
 *   - a plain left click on a tile flashes it (blink plus cyan scan sweep), then follows the link after 300 ms;
 *     a second tile click inside that delay replaces the first. Modifier and middle clicks, and reduced motion,
 *     are left to the browser.
 *   - Escape closes the open window by following its X link, unless the key is meant for a form field.
 */
const root = document.documentElement;
const DELAY = 300;
let pending: number | undefined;

document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (root.classList.contains('reduced')) return;
  const tile = (e.target as Element | null)?.closest<HTMLAnchorElement>('a.v2-tile');
  if (!tile || !tile.href) return;
  e.preventDefault();
  document.querySelectorAll('.v2-tile.active').forEach((t) => t.classList.remove('active'));
  tile.classList.remove('hit');
  void tile.offsetWidth; // restart the animation
  tile.classList.add('hit', 'active');
  window.clearTimeout(pending);
  const href = tile.href;
  pending = window.setTimeout(() => location.assign(href), DELAY);
});

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.matches('input, textarea, select') || t.isContentEditable);

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented || typing(e.target)) return;
  document.querySelector<HTMLAnchorElement>('.v2-close')?.click();
});

// Coming back through the history cache: drop the reaction left from before the page was left.
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  window.clearTimeout(pending);
  document.querySelectorAll('.v2-tile.hit, .v2-tile.active').forEach((t) => t.classList.remove('hit', 'active'));
});
