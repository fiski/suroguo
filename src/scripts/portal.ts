import { canRead, levelForHash, levelForPassword } from '../lib/clearance';
import { PASSWORD_HASHES } from '../config/passwords';
import { getReached, raiseReached, STORAGE_KEY } from '../lib/session';
import { filterDocs, type DocLike } from '../lib/archive';
import type { Level } from '../lib/levels';
import { afterBoot, crtActive, hit, leave, setHud } from './crt';

/** The hardest hit: someone tried a door their clearance does not open. */
const DENIED = { shake: 14, split: 9, flash: 0.12, ms: 560 };

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function persisted(level: Level): boolean {
  try {
    return storage()?.getItem(STORAGE_KEY) === level;
  } catch {
    return false;
  }
}

/** When storage is blocked, clearance travels between portal pages as #k=<password hash>. */
function handoffKey(): string | null {
  return new URLSearchParams(location.hash.slice(1)).get('k');
}

function currentLevel(): Level | null {
  const s = storage();
  const key = handoffKey();
  const fromKey = key ? levelForHash(key) : null;
  return fromKey ? raiseReached(s, fromKey) : getReached(s);
}

function carryHandoff(level: Level | null): void {
  const key = handoffKey();
  if (!key || !level || persisted(level)) return;
  document.querySelectorAll<HTMLAnchorElement>('a[href^="/portal"]').forEach((a) => {
    a.href = `${a.pathname}#k=${key}`;
  });
}

/** Forms ship with a disabled submit button so nothing is sent as a GET before the script runs. */
export function enableSubmit(form: HTMLFormElement): void {
  form.querySelector<HTMLButtonElement>('button[type=submit]')?.removeAttribute('disabled');
}

export function initLogin(): void {
  const form = document.getElementById('login') as HTMLFormElement | null;
  const error = document.getElementById('login-error');
  const ok = document.getElementById('login-ok');
  if (!form || !error) return;
  setHud({ level: currentLevel() }); // an incoming #k raises the in-memory level before any new login
  enableSubmit(form);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = form.elements.namedItem('password') as HTMLInputElement;
    const level = await levelForPassword(input.value);
    if (!level) {
      // restart the stamp so every failed attempt lands again
      error.hidden = true;
      void error.offsetWidth;
      error.hidden = false;
      input.select();
      hit(DENIED);
      return;
    }
    error.hidden = true;
    const reached = raiseReached(storage(), level);
    const suffix = persisted(reached) ? '' : `#k=${PASSWORD_HASHES[reached]}`;
    const href = `/portal/archive${suffix}`;
    setHud({ level: reached });
    if (!crtActive() || !ok) {
      location.href = href;
      return;
    }
    ok.hidden = false;
    ok.querySelector('[data-ok-level]')!.textContent = `Level ${reached}`;
    hit({ shake: 5, split: 7, flash: 0.35, ms: 520 });
    window.setTimeout(() => leave(href), 650);
  });
}

export function initArchive(): void {
  const level = currentLevel();
  const locked = document.getElementById('archive-locked');
  const list = document.getElementById('archive');
  const empty = document.getElementById('no-results');
  if (!locked || !list || !empty) return;
  setHud({ level });
  if (!level) {
    afterBoot(() => hit({ ...DENIED, shake: 8 }));
    return; // stays locked: list hidden by default
  }
  locked.hidden = true;
  list.hidden = false;
  document.querySelectorAll<HTMLElement>('[data-level-label]').forEach((el) => (el.textContent = level));

  const items = [...list.querySelectorAll<HTMLLIElement>('li[data-clearance]')];
  for (const li of items) li.classList.toggle('is-locked', !canRead(level, li.dataset.clearance as Level));

  // A withheld title is a door: knock and the tube kicks back.
  for (const li of items) {
    const knock = li.querySelector<HTMLButtonElement>('.title-redacted');
    const say = li.querySelector<HTMLElement>('.row-denied');
    let timer = 0;
    knock?.addEventListener('click', () => {
      if (!say) return;
      say.textContent = `Access denied / ${li.dataset.clearance} clearance required`;
      li.classList.add('is-denied');
      hit(DENIED);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        li.classList.remove('is-denied');
        say.textContent = '';
        knock.focus({ preventScroll: true });
      }, 1800);
    });
  }

  const docs: (DocLike & { el: HTMLLIElement })[] = items.map((el) => ({
    id: el.dataset.id ?? '',
    el,
    data: {
      date: el.dataset.date ?? '',
      clearance: el.dataset.clearance as Level,
      mission: el.dataset.mission ? { id: el.dataset.mission } : undefined,
    },
  }));

  const selects = [...document.querySelectorAll<HTMLSelectElement>('#filters select')];
  const apply = () => {
    const value = (name: string) => selects.find((s) => s.name === name)?.value || undefined;
    const shown = new Set(
      filterDocs(docs, { mission: value('mission'), year: value('year'), clearance: value('clearance') as Level | undefined }),
    );
    for (const d of docs) d.el.hidden = !shown.has(d);
    empty.hidden = shown.size > 0;
    const mission = selects.find((s) => s.name === 'mission');
    setHud({
      target: mission?.value ? mission.selectedOptions[0].text : 'All missions',
      type: `Index / ${shown.size} record${shown.size === 1 ? '' : 's'}`,
    });
    return shown;
  };
  const records = list.querySelector('.records');
  selects.forEach((s) =>
    s.addEventListener('change', () => {
      const shown = apply();
      // the list re-tunes: visible rows wipe back in, in order
      let n = 0;
      for (const d of docs) if (shown.has(d)) d.el.style.setProperty('--n', String(n++));
      records?.classList.remove('retune');
      void (records as HTMLElement | null)?.offsetWidth;
      records?.classList.add('retune');
      hit({ shake: 2, split: 4, ms: 260 });
    }),
  );
  apply();
  carryHandoff(level);
}

export function initDoc(): void {
  const level = currentLevel();
  const article = document.querySelector<HTMLElement>('article[data-clearance]');
  const body = article?.querySelector<HTMLElement>('.doc-body');
  const locked = article?.querySelector<HTMLElement>('.doc-locked');
  if (!article || !body || !locked) return;
  setHud({ level });
  if (canRead(level, article.dataset.clearance as Level)) {
    body.hidden = false;
    locked.hidden = true;
    if (crtActive()) {
      body.classList.add('tune');
      afterBoot(() => hit({ shake: 1.5, split: 6, flash: 0.08, ms: 800 }));
    }
  } else {
    afterBoot(() => hit(DENIED));
  }
  carryHandoff(level);
}
