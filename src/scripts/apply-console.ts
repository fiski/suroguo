/**
 * The sign-up form in the v2 console (src/components/v2/ApplyConsole.astro). Same rules as /apply: the Recital's
 * result reaches the form only through localStorage; where storage works and no Recital is on file, the form is
 * locked; where storage is blocked it is not (we cannot know). Off baseline is placed on file, not thanked for
 * heroism. Nothing is sent anywhere. While you type, the crew file in the viewer prints what you give it: a file
 * number, a profile contour and a hex dump, all seeded by your name. A mount function (v2-mounts.ts).
 */
import { loadRecital } from '../lib/recital';
import { contours, hexRows, seed } from '../lib/plate';
import { ROLES } from '../lib/roles';

function openStorage(): Storage | null {
  try {
    const s = window.localStorage;
    s.setItem('suroguo.probe', '1');
    s.removeItem('suroguo.probe');
    return s;
  } catch {
    return null;
  }
}

export function mountApply(root: HTMLElement): () => void {
  const $ = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`[data-a="${name}"]`)!;
  const form = $<HTMLFormElement>('form');
  const fields = $<HTMLFieldSetElement>('fields');
  const radios = [...root.querySelectorAll<HTMLInputElement>('input[name="role"]')];
  const name = form.elements.namedItem('name') as HTMLInputElement;
  const why = form.elements.namedItem('why') as HTMLTextAreaElement;
  const commit = form.elements.namedItem('commit') as HTMLInputElement;
  const file = $('file');

  // ---- the Recital on file ----
  const storage = openStorage();
  const recital = loadRecital(storage);
  const locked = storage !== null && recital === null;
  let recitalText = 'Not taken';
  if (recital) {
    root.dataset.recitalState = recital.within ? 'within' : 'off';
    recitalText = `${recital.within ? 'Within' : 'Off'} baseline, ${(recital.baselineMs / 1000).toFixed(2)} s`;
    $('rs-verdict').textContent = recital.within ? 'Within baseline' : 'Off baseline';
    const detail = $('rs-detail');
    detail.textContent = `Baseline ${(recital.baselineMs / 1000).toFixed(2)} s, ${recital.deviations} of ${recital.measured} deviations.`;
    detail.hidden = false;
  } else if (!storage) {
    recitalText = 'Unknown';
  }
  fields.disabled = locked;
  radios.forEach((r) => { r.disabled = locked; });
  form.dataset.locked = String(locked);
  if (recital && !recital.within) {
    $('thanks-label').textContent = 'Placed on file';
    $('thanks-line').textContent = 'Your application has been placed on file. Thank you for your interest in mankind’s future.';
    $('stamp-word').textContent = 'Placed on file';
  }

  // ---- ?role=<id> picks a role ----
  const wanted = new URLSearchParams(location.search).get('role');
  const pick = radios.find((r) => r.value === wanted);
  if (pick && !locked) pick.checked = true;

  // ---- the crew file and the steps follow the form ----
  const steps = new Map([...root.querySelectorAll<HTMLElement>('[data-step]')].map((li) => [li.dataset.step!, li]));
  const set = (key: string, text: string, empty: boolean) => {
    const dd = $(key);
    dd.textContent = text;
    dd.classList.toggle('empty', empty);
  };
  let lastSeed = '';
  function draw() {
    const n = name.value.trim(), w = why.value.trim();
    const role = ROLES.find((r) => r.id === radios.find((x) => x.checked)?.value);
    set('f-name', n || 'Unnamed candidate', !n);
    set('f-role', role?.title ?? 'Not chosen', !role);
    set('f-recital', recitalText, !recital);
    set('f-why', w || 'No statement', !w);

    // the number, the contour and the dump change with the name only
    const key = n.toUpperCase();
    if (key !== lastSeed) {
      lastSeed = key;
      const no = n ? String(Math.floor(seed(`crew:${key}`)() * 9000) + 1000) : '0000';
      $('file-no').textContent = `SMC-2030-${no}`;
      $('thanks-no').textContent = n ? `SMC-2030-${no}` : '';
      const g = $('contour');
      g.replaceChildren(...(n ? contours(`crew:${key}`, 100, 100, 84, 7) : []).map((d) => {
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', d);
        return p;
      }));
    }
    $('hex').textContent = (n || w) ? hexRows(`${n}/${role?.id ?? ''}/${w}`, 20, 3).join('\n') : '';

    const done = {
      recital: !!recital, role: !!role, name: !!n, why: !!w, commit: commit.checked, filed: file.hasAttribute('data-filed'),
    };
    for (const [k, li] of steps) li.classList.toggle('done', done[k as keyof typeof done]);
    $('steps-done').textContent = `${Object.values(done).filter(Boolean).length} / ${steps.size}`;
  }

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    const error = $('error');
    // the role list sits outside the fieldset; name the first missing thing in plain words
    const missing = !radios.some((r) => r.checked) ? 'Choose a role.'
      : !name.value.trim() ? 'Give your full name.'
      : !why.value.trim() ? 'Tell us why you want to go.'
      : !commit.checked ? 'Confirm that you understand the deployment.'
      : '';
    error.textContent = missing;
    if (missing) {
      const first = !radios.some((r) => r.checked) ? radios[0] : !name.value.trim() ? name : !why.value.trim() ? why : commit;
      first.focus();
      return;
    }
    radios.forEach((r) => { r.disabled = true; });
    form.hidden = true;
    file.setAttribute('data-filed', '');
    root.querySelector('.view-hud .mode')!.textContent = 'Crew file / Filed';
    draw();
    const confirmation = $('confirmation');
    confirmation.hidden = false;
    confirmation.focus({ preventScroll: true });
  };

  // on the console, not the form: the role list belongs to the form but sits in another pane, and its events
  // bubble through the panes, not through the form
  root.addEventListener('input', draw);
  root.addEventListener('change', draw);
  form.addEventListener('submit', onSubmit);
  draw();

  return () => {
    root.removeEventListener('input', draw);
    root.removeEventListener('change', draw);
    form.removeEventListener('submit', onSubmit);
  };
}
