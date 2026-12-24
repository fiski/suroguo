/**
 * What a v2 window runs. A window's content is swapped in and out of one living desktop (src/scripts/v2-router.ts),
 * so its scripts cannot be page scripts that run once: each one here is a mount function that starts on an element
 * and returns its stop. The components' own scripts leave everything inside a .v2-window to this list.
 *
 * Light mounts go in with the window (inside the view transition, so the window wipes in drawn). Heavy ones (WebGL
 * scenes: model decode and shader compile take a couple of hundred ms of main thread) start once the wipe is done;
 * their stills hold until then.
 *
 * Mounts are kept per element. An element the router carries from one window into the next (data-persist) keeps
 * running: unmount() spares it, and mount() skips an element that already runs. It hears 'v2:window' after the swap
 * to pick up its new surroundings.
 */
type Stop = () => void;
type MountFn = (el: HTMLElement) => Stop;
interface Mounter { sel: string; heavy: boolean; load: () => Promise<MountFn> }

/** A UTC clock in a window's HUD (the missions console's viewer). */
function mountClock(el: HTMLElement): Stop {
  const pad = (n: number) => String(n).padStart(2, '0');
  const tick = () => {
    const d = new Date();
    el.textContent = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} UTC`;
  };
  tick();
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}

/** Live Bennu in the operations console, at the stage the console shows ([data-stage]); carried across stage swaps,
 *  it eases to each new stage. */
async function opsScene(): Promise<MountFn> {
  const { startOperationsScene } = await import('./operations-scene');
  return (el) => {
    const labels = el.querySelector<HTMLElement>('.labels');
    const stageOf = () => Number(el.closest<HTMLElement>('[data-stage]')?.dataset.stage ?? 0);
    let handle: Awaited<ReturnType<typeof startOperationsScene>> = null;
    let stopped = false;
    if (labels) startOperationsScene(el, labels, stageOf, { pick: true }).then((h) => {
      if (!h) return;
      if (stopped) { h.stop(); return; }
      handle = h;
      (window as unknown as { suroguoOps?: typeof h }).suroguoOps = h;
      h.setStage(stageOf()); // the visitor may have picked another stage while the model loaded
    });
    const onWindow = () => handle?.setStage(stageOf());
    addEventListener('v2:window', onWindow);
    return () => { stopped = true; removeEventListener('v2:window', onWindow); handle?.stop(); };
  };
}

const MOUNTERS: Mounter[] = [
  { sel: '[data-clock]', heavy: false, load: async () => mountClock },
  { sel: '.orbit', heavy: false, load: () => import('./orbit-chart').then((m) => (el: HTMLElement) => m.mountOrbitChart(el, { intro: false })) },
  { sel: '#hud-countdown', heavy: false, load: () => import('./countdown-hud').then((m) => m.mountCountdownHud) },
  { sel: '.hairline-figure[data-figure]', heavy: false, load: () => import('./hairline-figure').then((m) => m.mountHairline) },
  { sel: '.mission-asteroid[data-model]', heavy: true, load: () => import('./mission-asteroid').then((m) => m.mountMissionAsteroid) },
  { sel: '#survey-grid', heavy: true, load: () => import('./survey-grid').then((m) => m.mountSurveyGrid) },
  { sel: '.ops #ops-scene', heavy: true, load: opsScene },
  { sel: '[data-ops-run]', heavy: false, load: () => import('./ops-sequence').then((m) => m.mountOpsSequence) },
  { sel: '[data-recital]', heavy: false, load: () => import('./recital-console').then((m) => m.mountRecital) },
  { sel: '.role-patch[data-role]', heavy: false, load: () => import('./patch-motion').then((m) => m.mountRolePatch) },
  { sel: '[data-apply]', heavy: false, load: () => import('./apply-console').then((m) => m.mountApply) },
];

const loaded = new Map<Mounter, Promise<MountFn>>();
const loadOf = (m: Mounter) => {
  let p = loaded.get(m);
  if (!p) { p = m.load(); loaded.set(m, p); }
  return p;
};
const present = (root: ParentNode) => MOUNTERS.filter((m) => root.querySelector(m.sel));

/** Fetches the code a window will need, so mounting it later does not wait on the network. */
export function preload(root: ParentNode): Promise<unknown> {
  return Promise.all(present(root).map(loadOf));
}

const live = new Map<HTMLElement, Stop>();

/** Mounts the light or the heavy part of a window, skipping elements that already run. `current` says whether the
 *  window is still the one on screen; once it is not, nothing more starts. */
export async function mount(root: ParentNode, heavy: boolean, current: () => boolean = () => true): Promise<void> {
  for (const m of present(root).filter((x) => x.heavy === heavy)) {
    let fn: MountFn;
    try { fn = await loadOf(m); } catch (err) { console.warn(`v2: ${m.sel} did not load.`, err); continue; }
    if (!current()) return;
    root.querySelectorAll<HTMLElement>(m.sel).forEach((el) => {
      if (live.has(el)) return;
      try { live.set(el, fn(el)); } catch (err) { console.warn(`v2: ${m.sel} did not start.`, err); }
    });
  }
}

/** Stops every mount except those inside the elements in `keep` (carried into the next window). */
export function unmount(keep: readonly Element[] = []) {
  for (const [el, stop] of live) {
    if (keep.some((k) => k.contains(el))) continue;
    live.delete(el);
    try { stop(); } catch { /* already gone */ }
  }
}
