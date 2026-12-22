/**
 * "Run the sequence" in the v2 operations console (OperationsConsole.astro): plays Opening Bennu stage by stage,
 * holding each for DWELL while a bar fills, then swapping to the next stage's window in place of the current
 * history entry (the router's 'replace' mode), so the live Bennu eases on and back leaves the sequence in one
 * step. The control is carried from stage to stage (data-persist), so this mount, its timer and its focus survive
 * each swap. Picking a stage yourself, or closing the window, stops it. After the last stage it holds there and
 * offers to run again from the survey. Under reduced motion the bar does not fill; the count says where it is.
 */
import { go } from './v2-router';

export const DWELL = 6500;

export function mountOpsSequence(el: HTMLElement): () => void {
  const button = el.querySelector<HTMLButtonElement>('button')!;
  const label = el.querySelector<HTMLElement>('[data-run-label]')!;
  const count = el.querySelector<HTMLElement>('[data-run-count]')!;
  const bar = el.querySelector<HTMLElement>('[data-run-bar]')!;
  const live = el.querySelector<HTMLElement>('[data-run-live]')!;
  const reduced = () => document.documentElement.classList.contains('reduced');

  let playing = false;
  let ours = false;   // the next window swap is one this control asked for
  let timer: number | undefined;
  let fill: Animation | null = null;

  /** The stage links of the console on screen, and which one is shown. */
  const stages = () => {
    const links = [...document.querySelectorAll<HTMLAnchorElement>('.v2-window-slot:not(.is-leaving) .ops .stage-list a')];
    return { links, at: Math.max(0, links.findIndex((a) => a.getAttribute('aria-current') === 'page')) };
  };

  function render() {
    const { links, at } = stages();
    const total = String(links.length).padStart(2, '0');
    count.textContent = `${String(at + 1).padStart(2, '0')} / ${total}`;
    el.dataset.playing = String(playing);
    button.setAttribute('aria-pressed', String(playing));
    label.textContent = playing ? 'Stop the sequence' : at === links.length - 1 && el.dataset.ran ? 'Run again' : 'Run the sequence';
  }

  function hold() {
    clearTimeout(timer);
    fill?.cancel();
    fill = null;
    if (!reduced()) {
      fill = bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: DWELL, easing: 'linear', fill: 'forwards' });
    }
    timer = window.setTimeout(next, DWELL);
  }

  function next() {
    const { links, at } = stages();
    if (at >= links.length - 1) { stop(); return; }
    ours = true;
    go(links[at + 1].href, 'replace');
  }

  function start() {
    const { links, at } = stages();
    playing = true;
    el.dataset.ran = '';
    render();
    if (at >= links.length - 1) { ours = true; go(links[0].href, 'replace'); return; } // run again from the survey
    hold();
  }

  function stop() {
    playing = false;
    clearTimeout(timer);
    fill?.cancel();
    fill = null;
    render();
  }

  const onClick = () => (playing ? stop() : start());
  // every window swap: ours moves the sequence on, anyone else's (a stage picked by hand) stops it
  const onWindow = () => {
    const mine = ours;
    ours = false;
    if (!playing) { render(); return; }
    if (!mine) { stop(); return; }
    const name = document.querySelector('.v2-window-slot:not(.is-leaving) .ops .cn-brief-name')?.textContent ?? '';
    const { at } = stages();
    live.textContent = `Stage ${String(at + 1).padStart(2, '0')}, ${name}`;
    render();
    hold();
  };

  button.addEventListener('click', onClick);
  addEventListener('v2:window', onWindow);
  render();
  return () => {
    stop();
    button.removeEventListener('click', onClick);
    removeEventListener('v2:window', onWindow);
  };
}
