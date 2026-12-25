/**
 * The v2 desktop stays alive between windows. Every window is still its own page (links, refresh, no-JS and the
 * history all work as pages), but with JS a window link does not load that page: the router fetches it, swaps in
 * its window, header, index and title, and pushes the URL, while the grid asteroid, the verse and the tiles keep
 * running.
 *
 * At desktop size a window grows out of its tile: an empty frame grows from the tile to the window's place and the
 * window fades in once it lands; closing runs it back into the tile the window came from (src/scripts/v2-frame.ts,
 * all on the compositor, no view transition: one would freeze the page while it snapshots and animate the box's
 * size on the main thread). The tile is the one pressed, or for an index row, the back button or a window opened
 * by link, the section's own tile (HOME). Window to window, and every swap below desktop size, runs as a
 * same-document view transition (CSS in V2Base).
 *
 * Window scripts are mounted and stopped here (src/scripts/v2-mounts.ts): light ones with the window, heavy ones
 * (WebGL) once the wipe is done. An element marked data-persist="<key>" that the next window also has is carried
 * into it, still running, in place of the new copy (the operations console's live Bennu across a stage swap).
 * Anything the router cannot handle (a fetch that fails, a page without the
 * desktop) falls back to an ordinary page load.
 *
 * Focus: a window starts with focus in its body (no ring on that arrival focus, see Window.astro); closing one
 * returns focus to its index row. The grid asteroid tile hears 'v2:window' ({ open, settled }: settled resolves when
 * the swap's transition is done) and holds while a window covers it.
 */
import { HOME as DESKTOP, sectionOf, returnTo, type SectionKey } from '../lib/v2';
import { preload, mount, unmount } from './v2-mounts';
import { grow, shrink, finishFrame } from './v2-frame';

const root = document.documentElement;
const trim = (p: string) => p.replace(/\/+$/, '') || '/';

/** True for a URL the desktop shows: the desktop itself or one of its windows. */
export function isRoute(url: URL): boolean {
  if (url.origin !== location.origin) return false;
  const p = trim(url.pathname);
  return p === DESKTOP || sectionOf(p) !== null;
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

// ---- the frame a window grows out of and shrinks back into ----
const DESK = matchMedia('(min-width: 64rem) and (min-height: 36rem)');
/** The tile a section's window grows from when no tile was pressed. */
const HOME: Record<SectionKey, string> = {
  about: 'recruit', missions: 'asteroid', operations: 'operations', careers: 'careers', voyage: 'countdown',
  recital: 'recital', apply: 'careers', credits: 'recruit', people: 'recruit',
};
let openedFrom: string | null = null; // data-tile of the tile the open window grew from

/** The box a window grows from for `tile`: the tile itself, except a tile outside the window's place (the careers
 *  tile, the Recital panel in the index column): its window grows from a box of its size centred in the tile field
 *  above the telemetry strip. */
function seedBox(tile: HTMLElement): { left: number; top: number; width: number; height: number } {
  const own = tile.getBoundingClientRect();
  if (tile.closest('.v2-field')) return own;
  const rects = [...document.querySelectorAll<HTMLElement>('.v2-field [data-tile]:not([data-tile="telemetry"])')]
    .map((t) => t.getBoundingClientRect()).filter((r) => r.width && r.height);
  if (!rects.length) return own;
  const left = Math.min(...rects.map((r) => r.left)), top = Math.min(...rects.map((r) => r.top));
  const right = Math.max(...rects.map((r) => r.right)), bottom = Math.max(...rects.map((r) => r.bottom));
  const width = Math.min(own.width, right - left), height = Math.min(own.height, bottom - top);
  return { left: (left + right - width) / 2, top: (top + bottom - height) / 2, width, height };
}

function tileFor(path: string, key: string | null): HTMLElement | null {
  const section = sectionOf(path);
  const k = key ?? (section && HOME[section]);
  return k ? document.querySelector<HTMLElement>(`.v2-desktop [data-tile="${k}"]`) : null;
}

// ---- the window on screen and what it runs ----
/** How a swap meets the history: a new entry, a step back or forward, or in place of the current entry (a played
 *  sequence, which should not leave one entry per step). */
type Mode = 'push' | 'pop' | 'replace';
let token = 0;
let shown = keyOf(new URL(location.href)); // the page the desktop shows, so a hash-only popstate is left alone
let active: ViewTransition | null = null;
let settled: Promise<unknown> = Promise.resolve(); // the swap's transition is done

// a closing window stays a moment, out of use, while it fades (is-leaving)
const slotOf = (d: Document) => d.querySelector<HTMLElement>('.v2-window-slot:not(.is-leaving)');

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
  const sel = returnTo(sectionOf(path));
  if (sel) document.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true });
}

function startHeavy(slot: HTMLElement | null, my: number) {
  if (slot) mount(slot, true, () => my === token);
}

/** Moves the new page's window and chrome into this document. With `keep`, a window closed by the swap stays in
 *  place, inert, and is returned, for the frame to fade it out (it removes it). */
function swap(doc: Document, url: URL, mode: Mode, keep = false): HTMLElement | null {
  const desktop = document.querySelector<HTMLElement>('.v2-desktop')!;
  const from = location.pathname;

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

  // the screen-reader page heading that the desktop carries outside the desktop
  const main = document.querySelector('main');
  main?.querySelectorAll(':scope > h1').forEach((h) => h.remove());
  const h1 = doc.querySelector('main > h1');
  if (main && h1) main.prepend(take(h1));

  // tiles marked as the open window (the careers tile), the field's cover state, the window itself
  const nextDesktop = doc.querySelector('.v2-desktop')!;
  for (const tile of desktop.querySelectorAll<HTMLElement>('[data-tile]')) {
    if (tile.closest('.v2-index')) continue; // came in with the new index (the Recital panel), already marked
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
  // a link inside the window that leads to the window replacing it (a target in the missions console) keeps
  // focus: the new window's copy of it takes it, instead of the body
  const held = document.activeElement instanceof HTMLAnchorElement && cur?.contains(document.activeElement)
    && keyOf(new URL(document.activeElement.href)) === keyOf(url);
  // live elements the new window also has are carried into it in place of its copies, and keep running
  const carry: [copy: Element, own: Element][] = [];
  if (next && cur) {
    for (const copy of next.querySelectorAll<HTMLElement>('[data-persist]')) {
      const own = cur.querySelector(`[data-persist="${CSS.escape(copy.dataset.persist!)}"]`);
      if (own) carry.push([copy, own]);
    }
  }
  // focus inside a carried element (the operations console's sequence control) stays where it is
  const focused = document.activeElement instanceof HTMLElement && carry.some(([, own]) => own.contains(document.activeElement))
    ? document.activeElement : null;
  unmount(carry.map(([, own]) => own));
  let left: HTMLElement | null = null;
  if (next && cur) {
    cur.replaceWith(take(next));
    for (const [copy, own] of carry) copy.replaceWith(own); // within this document: the old window is only detached
  }
  else if (next) desktop.append(take(next));
  else if (cur && keep) {
    left = cur;
    cur.classList.add('is-leaving');
    cur.inert = true;
    cur.setAttribute('aria-hidden', 'true');
  } else cur?.remove();

  if (mode === 'push') history.pushState(null, '', url.href);
  else if (mode === 'replace') history.replaceState(null, '', url.href);
  shown = keyOf(url);
  dispatchEvent(new CustomEvent('v2:window', { detail: { open, settled } }));

  const body = slotOf(document)?.querySelector<HTMLElement>('.v2-window-body');
  const same = held ? [...(body?.querySelectorAll<HTMLAnchorElement>('a[href]') ?? [])].find((a) => keyOf(new URL(a.href)) === keyOf(url)) : null;
  if (focused?.isConnected) focused.focus({ preventScroll: true });
  else if (same) same.focus({ preventScroll: true });
  else if (body) {
    arrive(body);
    if (url.hash) document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView();
  } else focusRow(from);
  // below the desktop size the document scrolls: a new window starts at the top, as a page load would
  if (mode === 'push' && !url.hash) scrollTo(0, 0);
  return left;
}

/** Shows the window for a URL: fetch, styles and code first, then the swap inside a view transition. `from` is
 *  the tile pressed for it, if any. */
export async function go(href: string, mode: Mode = 'push', from?: HTMLElement) {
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

  // open, close or window to window, and the tile a window grows from or shrinks into
  const wasOpen = !!slotOf(document), willOpen = !!slotOf(doc);
  const closing = wasOpen && !willOpen ? tileFor(location.pathname, openedFrom) : null;
  openedFrom = (willOpen && from?.dataset.tile) || null; // none: the section's own tile
  const opening = !wasOpen && willOpen ? from ?? tileFor(url.pathname, null) : null;
  active?.skipTransition();
  finishFrame();
  const reduced = root.classList.contains('reduced');
  const motion = !reduced && 'startViewTransition' in document;

  const mountLight = async () => {
    const slot = slotOf(document);
    if (slot) await mount(slot, false, () => my === token);
  };

  // open or close at desktop size: the frame
  const tile = opening ?? closing;
  const tileBox = !reduced && DESK.matches && tile ? seedBox(tile) : null;
  if (tileBox?.width && tileBox.height) {
    let land!: () => void;
    settled = new Promise<void>((r) => { land = r; });
    const winBox = closing ? slotOf(document)!.getBoundingClientRect() : null;
    const left = swap(doc, url, mode, !!closing);
    const slot = slotOf(document);
    const run = slot ? grow(tileBox, slot.getBoundingClientRect(), slot)
      : left && winBox ? shrink(winBox, tileBox, left)
      : Promise.resolve();
    run.then(land);
    await mountLight();
    settled.then(() => { if (my === token) startHeavy(slotOf(document), my); });
    return;
  }

  const update = async () => {
    swap(doc, url, mode);
    await mountLight();
  };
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
  mount(first, false, () => my === token);
  const w = window as unknown as { suroguoRevealed?: Promise<void> };
  (w.suroguoRevealed ?? Promise.resolve()).then(() => { if (my === token) startHeavy(first, my); });
}

addEventListener('popstate', () => {
  const key = keyOf(new URL(location.href));
  if (key === shown) return; // only the hash moved
  shown = key;
  go(location.href, 'pop');
});