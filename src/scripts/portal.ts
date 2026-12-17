import { canRead, levelForHash, levelForPassword } from '../lib/clearance';
import { PASSWORD_HASHES } from '../config/passwords';
import { getReached, raiseReached, STORAGE_KEY } from '../lib/session';
import { filterDocs, type DocLike } from '../lib/archive';
import type { Level } from '../lib/levels';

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
  if (!form || !error) return;
  currentLevel(); // an incoming #k raises the in-memory level before any new login
  enableSubmit(form);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = form.elements.namedItem('password') as HTMLInputElement;
    const level = await levelForPassword(input.value);
    if (!level) {
      error.hidden = false;
      input.select();
      return;
    }
    error.hidden = true;
    const reached = raiseReached(storage(), level);
    const suffix = persisted(reached) ? '' : `#k=${PASSWORD_HASHES[reached]}`;
    location.href = `/portal/archive${suffix}`;
  });
}

export function initArchive(): void {
  const level = currentLevel();
  const locked = document.getElementById('archive-locked');
  const list = document.getElementById('archive');
  const empty = document.getElementById('no-results');
  if (!locked || !list || !empty) return;
  if (!level) return; // stays locked: list hidden by default
  locked.hidden = true;
  list.hidden = false;
  document.querySelectorAll<HTMLElement>('[data-level-label]').forEach((el) => (el.textContent = level));

  const items = [...list.querySelectorAll<HTMLLIElement>('li[data-clearance]')];
  for (const li of items) li.classList.toggle('is-locked', !canRead(level, li.dataset.clearance as Level));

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
  };
  selects.forEach((s) => s.addEventListener('change', apply));
  apply();
  carryHandoff(level);
}

export function initDoc(): void {
  const level = currentLevel();
  const article = document.querySelector<HTMLElement>('article[data-clearance]');
  const body = article?.querySelector<HTMLElement>('.doc-body');
  const locked = article?.querySelector<HTMLElement>('.doc-locked');
  if (!article || !body || !locked) return;
  if (canRead(level, article.dataset.clearance as Level)) {
    body.hidden = false;
    locked.hidden = true;
  }
  carryHandoff(level);
}
