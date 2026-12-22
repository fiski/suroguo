/**
 * The frame a v2 window grows out of its tile in, and shrinks back into (src/scripts/v2-router.ts).
 *
 * Every moving part is transform and opacity, so the whole effect runs on the compositor: the main thread can be
 * busy laying out the window that just arrived, drawing the orbit chart or starting the grid asteroid without a
 * dropped frame here. The frame is an empty panel in the page colour and four 1px hairlines, each stretched only
 * along its length, so the lines stay one pixel wide at every size (a scaled box would scale its border too).
 * The hairlines are --fg: at half opacity they are --hair-strong, the window's own border, which they land on.
 *
 * It sits at the window's place, fixed, just before the window slot in the desktop and on the slot's layer: over
 * the tiles and a press still running in one, under the window. It is transformed down to the tile's box; the
 * window itself only fades: in once the frame has landed, out before the frame leaves.
 */

type Box = { left: number; top: number; width: number; height: number };

const GROW = { duration: 440, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' };
const SHRINK = { duration: 380, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', delay: 60 };
const WINDOW_IN = { delay: 300, duration: 200 };
const WINDOW_OUT = { duration: 140 };
const LET_GO = 120; // the frame fades off the tile once it is there

let el: HTMLElement | null = null;
let running: Animation[] = [];
let leavingEl: HTMLElement | null = null;

/** Ends a frame still running: every animation jumps to its end, the frame goes. */
export function finishFrame() {
  for (const a of running) { try { a.finish(); } catch { /* cancelled */ } }
  running = [];
  el?.remove();
  el = null;
  leavingEl?.remove();
  leavingEl = null;
}

/** The transforms that put each part of a frame laid over `win` onto `box` instead. */
function parts(win: Box, box: Box) {
  const dx = box.left - win.left, dy = box.top - win.top;
  const sx = box.width / win.width, sy = box.height / win.height;
  const dr = box.left + box.width - (win.left + win.width), db = box.top + box.height - (win.top + win.height);
  return {
    fill: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
    top: `translate(${dx}px, ${dy}px) scaleX(${sx})`,
    bottom: `translate(${dx}px, ${db}px) scaleX(${sx})`,
    left: `translate(${dx}px, ${dy}px) scaleY(${sy})`,
    right: `translate(${dr}px, ${dy}px) scaleY(${sy})`,
  };
}

const ID = 'translate(0px, 0px) scale(1, 1)';
const IDX = 'translate(0px, 0px) scaleX(1)';
const IDY = 'translate(0px, 0px) scaleY(1)';

function build(win: Box, slot: HTMLElement): Record<'fill' | 'top' | 'bottom' | 'left' | 'right', HTMLElement> {
  finishFrame();
  el = document.createElement('div');
  el.className = 'v2-frame';
  el.setAttribute('aria-hidden', 'true');
  Object.assign(el.style, {
    position: 'fixed', left: `${win.left}px`, top: `${win.top}px`, width: `${win.width}px`, height: `${win.height}px`,
    zIndex: '2', pointerEvents: 'none', contain: 'size layout style', // no paint containment: it would clip the frame to the window's box, and the careers tile is outside it
  });
  const part = (css: Partial<CSSStyleDeclaration>) => {
    const p = document.createElement('i');
    Object.assign(p.style, { position: 'absolute', display: 'block', willChange: 'transform, opacity' }, css);
    el!.append(p);
    return p;
  };
  const line = 'var(--fg)';
  const made = {
    fill: part({ inset: '0', background: 'var(--bg)', transformOrigin: '0 0' }),
    top: part({ left: '0', top: '0', width: '100%', height: '1px', background: line, transformOrigin: '0 0' }),
    bottom: part({ left: '0', bottom: '0', width: '100%', height: '1px', background: line, transformOrigin: '0 100%' }),
    left: part({ left: '0', top: '0', width: '1px', height: '100%', background: line, transformOrigin: '0 0' }),
    right: part({ right: '0', top: '0', width: '1px', height: '100%', background: line, transformOrigin: '100% 0' }),
  };
  slot.before(el);
  return made;
}

const done = (anims: Animation[]) =>
  Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(() => {});

/** Grows a frame from `tile` to the window's place, then fades the window (`slot`) in over it. */
export function grow(tile: Box, win: Box, slot: HTMLElement): Promise<void> {
  const p = build(win, slot);
  const from = parts(win, tile);
  const t = { ...GROW, fill: 'both' as const };
  const lines = [p.top, p.bottom, p.left, p.right];
  running = [
    p.fill.animate([{ transform: from.fill }, { transform: ID }], t),
    p.top.animate([{ transform: from.top }, { transform: IDX }], t),
    p.bottom.animate([{ transform: from.bottom }, { transform: IDX }], t),
    p.left.animate([{ transform: from.left }, { transform: IDY }], t),
    p.right.animate([{ transform: from.right }, { transform: IDY }], t),
    // bright while it travels, the window's own border weight as it lands
    ...lines.map((l) => l.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0.5 }], { duration: GROW.duration, fill: 'both' })),
    slot.animate([{ opacity: 0 }, { opacity: 1 }], { ...WINDOW_IN, easing: 'linear', fill: 'backwards' }),
  ];
  const mine = el;
  return done(running).then(() => { if (el === mine) finishFrame(); });
}

/** Fades the window (`leaving`, already out of the page's flow) out, then shrinks the frame into `tile`. */
export function shrink(win: Box, tile: Box, leaving: HTMLElement): Promise<void> {
  const p = build(win, leaving);
  const to = parts(win, tile);
  const t = { ...SHRINK, fill: 'both' as const };
  const lines = [p.top, p.bottom, p.left, p.right];
  const total = SHRINK.delay + SHRINK.duration + LET_GO;
  const out = leaving.animate([{ opacity: 1 }, { opacity: 0 }], { ...WINDOW_OUT, easing: 'linear', fill: 'forwards' });
  leavingEl = leaving;
  out.finished.then(() => { leaving.remove(); if (leavingEl === leaving) leavingEl = null; }, () => leaving.remove());
  running = [
    out,
    p.fill.animate([{ transform: ID }, { transform: to.fill }], t),
    p.top.animate([{ transform: IDX }, { transform: to.top }], t),
    p.bottom.animate([{ transform: IDX }, { transform: to.bottom }], t),
    p.left.animate([{ transform: IDY }, { transform: to.left }], t),
    p.right.animate([{ transform: IDY }, { transform: to.right }], t),
    ...lines.map((l) => l.animate([{ opacity: 0.5 }, { opacity: 1, offset: 0.3 }], { duration: total, fill: 'both' })),
    // and lets go of the tile
    el!.animate([{ opacity: 1 }, { opacity: 1, offset: 1 - LET_GO / total }, { opacity: 0 }], { duration: total, fill: 'both' }),
  ];
  const mine = el;
  return done(running).then(() => { if (el === mine) finishFrame(); });
}
