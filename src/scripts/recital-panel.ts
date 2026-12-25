/**
 * The desktop's Recital panel (the bar in the index column, Desktop.astro) once a Recital is on file: it shows the
 * result where the verse was, and its bar leads on to the sign-up instead of back to the Recital. The page arrives
 * with the panel as it is before the Recital (the server cannot know), so this repaints it on load, after every
 * window swap (the router brings in a fresh index from the server; 'v2:window' fires in the same task, so the
 * untouched panel is never drawn) and the moment a Recital finishes ('suroguo:recital', from recital-console.ts).
 */
import { loadRecital, RECITAL_EVENT } from '../lib/recital';

function storage(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}

export function paintRecitalPanel(): void {
  const panel = document.querySelector<HTMLAnchorElement>('.v2-index a.v2-recital');
  if (!panel) return;
  const r = loadRecital(storage());
  if (!r) return;
  panel.dataset.state = r.within ? 'within' : 'off';
  panel.href = '/v2/apply';
  if (location.pathname.replace(/\/$/, '') === '/v2/apply') panel.setAttribute('aria-current', 'page');
  else panel.removeAttribute('aria-current');
  const set = (sel: string, text: string) => { const el = panel.querySelector(sel); if (el) el.textContent = text; };
  set('.v2-label i', '/ On file');
  set('.v2-recital-verdict', r.within ? 'Within baseline' : 'Off baseline');
  set('.v2-recital-detail', `${(r.baselineMs / 1000).toFixed(2)} s, ${r.deviations} of ${r.measured} deviations`);
  set('.v2-recital-go span', r.within ? 'Sign up for Voyage 2030' : 'File your application');
}

paintRecitalPanel();
addEventListener('v2:window', paintRecitalPanel);
addEventListener(RECITAL_EVENT, paintRecitalPanel);
