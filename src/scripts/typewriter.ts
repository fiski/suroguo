import { typeFrames } from '../lib/typewriter';

export interface TypeTiming {
  /** delay per letter typed */
  typeMs: number;
  /** delay per letter deleted */
  deleteMs: number;
  /** how long each finished line stays */
  holdMs: number;
  /** how long the first line (already in the HTML) stays before the first change */
  firstHoldMs: number;
}

const DEFAULTS: TypeTiming = { typeMs: 50, deleteMs: 25, holdMs: 3000, firstHoldMs: 4000 };

/**
 * Cycles `el` through `lines`: delete the shown line letter by letter, type the next, hold, repeat.
 * `lines[0]` is expected to be in `el` already. `data-typing` is set while letters change (for the caret).
 * Pauses, keeping its place, while `el` is off-screen or the tab is hidden.
 */
export function startTypewriter(el: HTMLElement, lines: readonly string[], timing: Partial<TypeTiming> = {}): { stop(): void } {
  const t = { ...DEFAULTS, ...timing };
  let index = 0;
  let frames: string[] = [];
  let timer = 0;
  let remaining = t.firstHoldMs;
  let waitStart = 0;
  let onScreen = true;
  let visible = document.visibilityState === 'visible';
  let stopped = false;

  const wait = (ms: number) => {
    remaining = ms;
    waitStart = performance.now();
    timer = window.setTimeout(step, ms);
  };

  function step() {
    timer = 0;
    if (!frames.length) {
      index = (index + 1) % lines.length;
      frames = typeFrames(el.textContent ?? '', lines[index]);
      el.dataset.typing = '';
    }
    const shown = frames.shift()!;
    el.textContent = shown;
    if (frames.length) wait(frames[0].length < shown.length ? t.deleteMs : t.typeMs);
    else {
      delete el.dataset.typing;
      wait(t.holdMs);
    }
  }

  const sync = () => {
    const run = onScreen && visible && !stopped;
    if (!run && timer) {
      clearTimeout(timer);
      timer = 0;
      remaining = Math.max(0, remaining - (performance.now() - waitStart));
    } else if (run && !timer) {
      wait(remaining);
    }
  };

  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); });
  io.observe(el.parentElement ?? el); // the span itself is empty mid-change
  const onVis = () => { visible = document.visibilityState === 'visible'; sync(); };
  document.addEventListener('visibilitychange', onVis);
  sync();

  return {
    stop() {
      stopped = true;
      sync();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    },
  };
}

/**
 * Types `text` into `el` once, letter by letter (`typeFrames('', text)`), with `data-typing` set meanwhile.
 * Paced by elapsed time, not by a timer per letter, so a busy main thread skips ahead instead of dragging on.
 * Resolves when the whole text is shown.
 */
export function typeIn(el: HTMLElement, text: string, ms = 35): Promise<void> {
  const frames = typeFrames('', text);
  const start = performance.now();
  el.textContent = '';
  el.dataset.typing = '';
  return new Promise((resolve) => {
    const step = () => {
      const n = Math.min(Math.floor((performance.now() - start) / ms) + 1, frames.length);
      el.textContent = frames[n - 1] ?? '';
      if (n >= frames.length) { delete el.dataset.typing; resolve(); return; }
      window.setTimeout(step, ms);
    };
    step();
  });
}
