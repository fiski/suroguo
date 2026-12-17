import { LEVELS, type Level } from './levels';
import { rank } from './clearance';

export const STORAGE_KEY = 'suroguo.clearance';

// Fallback for when storage is unavailable (private windows, blocked site data).
let memory: Level | null = null;

function isLevel(v: unknown): v is Level {
  return typeof v === 'string' && (LEVELS as readonly string[]).includes(v);
}

export function getReached(storage: Storage | null): Level | null {
  let stored: string | null = null;
  try {
    stored = storage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    stored = null;
  }
  const fromStorage = isLevel(stored) ? stored : null;
  if (fromStorage && memory) return rank(fromStorage) >= rank(memory) ? fromStorage : memory;
  return fromStorage ?? memory;
}

export function raiseReached(storage: Storage | null, level: Level): Level {
  const current = getReached(storage);
  const next = current && rank(current) >= rank(level) ? current : level;
  memory = next;
  try {
    storage?.setItem(STORAGE_KEY, next);
  } catch {
    /* storage blocked: memory fallback holds it for this page */
  }
  return next;
}

/** Test helper: clears the in-memory fallback. */
export function _resetMemory(): void {
  memory = null;
}
