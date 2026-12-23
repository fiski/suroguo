/**
 * Linked tiles: pointing at or focusing a part of the desktop (an index row, a tile, a row in a tile) lights every
 * other part that shares one of its data-link tokens (src/lib/links.ts) with .is-linked. Lighting is a static
 * state styled in Desktop.astro and TelemetryTile.astro, so it stays under reduced motion. Nothing lights while a
 * window is open: the tiles are under it. The router toggles .is-open and replaces the index on every swap, so the
 * open state is read at event time and the lit set is dropped on 'v2:window'.
 */
import { shares } from '../lib/links';

const PARTS = '.v2-desktop [data-link]';
let source: Element | null = null;

const clear = () => {
  source = null;
  for (const el of document.querySelectorAll('.v2-desktop .is-linked')) el.classList.remove('is-linked');
};

const light = (target: EventTarget | null) => {
  const from = target instanceof Element ? target.closest(PARTS) : null;
  if (!from || document.querySelector('.v2-desktop.is-open')) { if (source) clear(); return; }
  if (from === source) return;
  clear();
  source = from;
  const mine = from.getAttribute('data-link');
  for (const el of document.querySelectorAll(PARTS)) {
    if (el !== from && shares(mine, el.getAttribute('data-link'))) el.classList.add('is-linked');
  }
};

document.addEventListener('pointerover', (e) => light(e.target));
document.addEventListener('focusin', (e) => light(e.target));
document.addEventListener('focusout', (e) => {
  const next = e.relatedTarget;
  if (!(next instanceof Element) || !next.closest('.v2-desktop')) clear();
});
document.documentElement.addEventListener('pointerleave', clear);
addEventListener('v2:window', clear);
addEventListener('pagehide', clear);
