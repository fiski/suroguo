/**
 * The v2 desktop stays alive between windows. Every window is still its own page (links, refresh, no-JS and the
 * history all work as pages), but with JS a window link does not load that page: the router fetches it, swaps in
 * its window, header, index and title, and pushes the URL. The swap runs as a same-document view transition, so
 * the window wipes in and out (CSS in V2Base) while the grid asteroid, the verse and the tiles keep running.
 *
 * Window scripts are mounted and stopped here (src/scripts/v2-mounts.ts): light ones with the window, heavy ones
 * (WebGL) once the wipe is done. Anything the router cannot handle (a fetch that fails, a page without the
 * desktop) falls back to an ordinary page load.
 *
 * Focus: a window starts with focus in its body (no ring on that arrival focus, see Window.astro); closing one
 * returns focus to its index row. The grid asteroid tile hears 'v2:window' ({ open, settled }: settled resolves when
 * the swap's transition is done) and holds while a window covers it.
 */
import { INDEX, sectionOf } from '../lib/v2';
import { preload, mount } from './v2-mounts';

const root = document.documentElement;
const trim = (p: string) => p.replace(/\/+$/, '') || '/';

/** True for a URL the desktop shows: /v2 itself or one of its windows. */
export function isRoute(url: URL): boolean {
  if (url.origin !== location.origin) return false;
  const p = trim(url.pathname);
  return p === '/v2' || (p.startsWith('/v2/') && sectionOf(p) !== null);
}

// ---- pages: fetched once, parsed fresh for each swap (their nodes are moved into this document) ----
const pages = new Map<string, Promise<string>>();
const keyOf = (url: URL) => trim(url.pathname) + url.search;
function fetchPage(url: URL): Promise<string> {
  const key = keyOf(url);
  let p = pages.get(key);
  if (!p) {
    p = fetch(key, { credentials: 'same-origin' }).then((r) => {
      if (!r.ok || !r.headers.get('content-type')?.includes('text/html')) throw new Error(`${r.status}`);
      return r.text();
    });
    p.catch(() => pages.delete(key));
    pages.set(key, p);
  }
  return p;
}

/** Starts fetching a window page ahead of a click (press, hover, focus). */
export function prefetch(href: string) {
  const url = new URL(href, location.href);
  if (isRoute(url) && keyOf(url) !== keyOf(new URL(location.href))) fetchPage(url).catch(() => {});
}

/** The new page's stylesheets that this document lacks (a window's component styles), loaded before the swap. */
function addStyles(doc: Document): Promise<unknown> {
  const have = new Set([...document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]')].map((l) => l.href));
  const texts = new Set([...document.querySelectorAll('style')].map((s) => s.textContent));
  const waits: Promise<unknown>[] = [];
  for (const el of doc.head.querySelectorAll<HTMLLinkElement | HTMLStyleElement>('link[rel=stylesheet], style')) {
    if (el instanceof HTMLLinkElement) {
      const href = new URL(el.getAttribute('href')!, location.href).href;
      if (have.has(href)) continue;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      waits.push(new Promise((done) => { link.onload = link.onerror = done; }));
      document.head.append(link);
      have.add(href);
    } else if (!texts.has(el.textContent)) {
      document.head.append(document.importNode(el, true));
      texts.add(el.textContent);
    }
  }
  return Promise.all(waits);
}

// ---- the window on screen and what it runs ----
let stopLight: () => void = () => {};
let stopHeavy: () => void = () => {};
let token = 0;
let shown = keyOf(new URL(location.href)); // the page the desktop shows, so a hash-only popstate is left alone
let active: ViewTransition | null = null;
let settled: Promise<unknown> = Promise.resolve(); // the swap's transition is done

const slotOf = (d: Document) => d.querySelector<HTMLElement>('.v2-window-slot');

/** Puts focus in a window's body, with no ring for that arrival focus. */
export function arrive(body: HTMLElement) {
  body.dataset.arrived = '';
  const settle = () => {
    if (!document.hasFocus()) return; // the tab or the app lost focus; the body still holds it
    delete body.dataset.arrived;
    body.removeEventListener('blur', settle);
  };
  body.addEventListener('blur', settle);
  body.focus({ preventScroll: true });
}

function focusRow(path: string) {
  const row = INDEX.find((r) => r.key === sectionOf(path));
  if (row) document.querySelector<HTMLElement>(`.v2-index a[href="${row.href}"]`)?.focus({ preventScroll: true });
}

function startHeavy(slot: HTMLElement | null, my: number) {
  if (!slot) return;
  mount(slot, true).then((stop) => { if (my === token) stopHeavy = stop; else stop(); });
}

/** Moves the new page's window and chrome into this document. */
function swap(doc: Document, url: URL, mode: 'push' | 'pop') {
  const desktop = document.querySelector<HTMLElement>('.v2-desktop')!;
  const from = location.pathname;
  stopLight(); stopHeavy();
  stopLight = stopHeavy = () => {};

  const take = <T extends Element>(el: T) => {
    el.querySelectorAll('script').forEach((s) => s.remove()); // its code runs through v2-mounts, not page scripts
    return document.adoptNode(el);
  };
  const replace = (sel: string) => {
    const next = doc.querySelector(sel), cur = document.querySelector(sel);
    if (next && cur) cur.replaceWith(take(next));
  };

  document.title = doc.title;
  const desc = doc.querySelector('meta[name=description]')?.getAttribute('content');
  if (desc) document.querySelector('meta[name=description]')?.setAttribute('content', desc);
  replace('header.site-header');
  replace('.v2-index');

  // the screen-reader page heading that /v2 carries outside the desktop
  const main = document.querySelector('main');
  main?.querySelectorAll(':scope > h1').forEach((h) => h.remove());
  const h1 = doc.querySelector('main > h1');
  if (main && h1) main.prepend(take(h1));

  // tiles marked as the open window (the careers tile), the field's cover state, the window itself
  const nextDesktop = doc.querySelector('.v2-desktop')!;
  for (const tile of desktop.querySelectorAll<HTMLElement>('[data-tile]')) {
    const cur = nextDesktop.querySelector(`[data-tile="${tile.dataset.tile}"]`)?.getAttribute('aria-current');
    if (cur) tile.setAttribute('aria-current', cur); else tile.removeAttribute('aria-current');
  }
  const open = nextDesktop.classList.contains('is-open');
  desktop.classList.toggle('is-open', open);
  const field = desktop.querySelector<HTMLElement>('.v2-field');
  if (field) {
    field.inert = open;
    if (open) field.setAttribute('aria-hidden', 'true'); else field.removeAttribute('aria-hidden');
  }
  const next = slotOf(doc), cur = slotOf(document);
  if (next && cur) cur.replaceWith(take(next));
  else if (next) desktop.append(take(next));
  else cur?.remove();

  if (mode === 'push') history.pushState(null, '', url.href);
  shown = keyOf(url);
  dispatchEvent(new CustomEvent('v2:window', { detail: { open, settled } }));

  const body = document.querySelector<HTMLElement>('.v2-window-body');
  if (body) {
    arrive(body);
    if (url.hash) document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView();
  } else focusRow(from);
  // below the desktop size the document scrolls: a new window starts at the top, as a page load would
  if (mode === 'push' && !url.hash) scrollTo(0, 0);
}

/** Shows the window for a URL: fetch, styles and code first, then the swap inside a view transition. */
export async function go(href: string, mode: 'push' | 'pop' = 'push') {
  const url = new URL(href, location.href);
  const my = ++token;
  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(await fetchPage(url), 'text/html');
    if (!doc.querySelector('.v2-desktop')) throw new Error('no desktop');
    const slot = slotOf(doc);
    await Promise.all([addStyles(doc), slot ? preload(slot) : null]);
  } catch {
    if (my === token) location.assign(url.href); // an ordinary page load does the rest
    return;
  }
  if (my !== token) return; // a later click won

  const update = async () => {
    swap(doc, url, mode);
    const slot = slotOf(document);
    if (slot) { const stop = await mount(slot, false); if (my === token) stopLight = stop; else stop(); }
  };
  active?.skipTransition();
  const motion = !root.classList.contains('reduced') && 'startViewTransition' in document;
  if (!motion) {
    settled = Promise.resolve();
    await update();
    startHeavy(slotOf(document), my);
    return;
  }
  const t = document.startViewTransition(update); // update runs later, once the old view is captured
  active = t;
  settled = t.finished.catch(() => {});
  t.ready.catch(() => {});
  t.updateCallbackDone.catch(() => {});
  t.finished.catch(() => {}).finally(() => {
    if (active === t) active = null;
    if (my === token) startHeavy(slotOf(document), my);
  });
}

// ---- start: the window this page was loaded with, then back and forward ----
const first = slotOf(document);
if (first) {
  const my = token;
  mount(first, false).then((stop) => { if (my === token) stopLight = stop; else stop(); });
  const w = window as unknown as { suroguoRevealed?: Promise<void> };
  (w.suroguoRevealed ?? Promise.resolve()).then(() => { if (my === token) startHeavy(first, my); });
}

addEventListener('popstate', () => {
  const key = keyOf(new URL(location.href));
  if (key === shown) return; // only the hash moved
  shown = key;
  go(location.href, 'pop');
});