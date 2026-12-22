/**
 * What a v2 window runs. A window's content is swapped in and out of one living desktop (src/scripts/v2-router.ts),
 * so its scripts cannot be page scripts that run once: each one here is a mount function that starts on an element
 * and returns its stop. The components' own scripts leave everything inside a .v2-window to this list.
 *
 * Light mounts go in with the window (inside the view transition, so the window wipes in drawn). Heavy ones (WebGL
 * scenes: model decode and shader compile take a couple of hundred ms of main thread) start once the wipe is done;
 * their stills hold until then.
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

const MOUNTERS: Mounter[] = [
  { sel: '[data-clock]', heavy: false, load: async () => mountClock },
  { sel: '.orbit', heavy: false, load: () => import('./orbit-chart').then((m) => (el: HTMLElement) => m.mountOrbitChart(el, { intro: false })) },
  { sel: '#hud-countdown', heavy: false, load: () => import('./countdown-hud').then((m) => m.mountCountdownHud) },
  { sel: '.hairline-figure[data-figure]', heavy: false, load: () => import('./hairline-figure').then((m) => m.mountHairline) },
  { sel: '.mission-asteroid[data-model]', heavy: true, load: () => import('./mission-asteroid').then((m) => m.mountMissionAsteroid) },
  { sel: '#survey-grid', heavy: true, load: () => import('./survey-grid').then((m) => m.mountSurveyGrid) },
  // the story's scene starts on its own when it comes near; the rail, the scroll mapping and the typed lines with it
  { sel: '.story', heavy: true, load: () => import('./operations-page').then((m) => (el: HTMLElement) => m.mountOperationsPage(el.closest('.v2-window') ?? el)) },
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

/** Mounts the light or the heavy part of a window; resolves to their stop. */
export async function mount(root: ParentNode, heavy: boolean): Promise<Stop> {
  const stops: Stop[] = [];
  for (const m of present(root).filter((x) => x.heavy === heavy)) {
    try {
      const fn = await loadOf(m);
      root.querySelectorAll<HTMLElement>(m.sel).forEach((el) => stops.push(fn(el)));
    } catch (err) {
      console.warn(`v2: ${m.sel} did not start.`, err);
    }
  }
  return () => stops.forEach((s) => { try { s(); } catch { /* already gone */ } });
}
