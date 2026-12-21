import { LEVELS, type Level } from './levels';
import { PASSWORD_HASHES, TEMP_BOARD_HASH } from '../config/passwords';

export function rank(level: Level): number {
  return LEVELS.indexOf(level) + 1;
}

export function canRead(reached: Level | null, doc: Level): boolean {
  return reached !== null && rank(reached) >= rank(doc);
}

// Punctuation and quotes a visitor may copy along with a phrase; only stripped at the ends.
const EDGE = /^[\s.,;:!?"'“”‘’]+|[\s.,;:!?"'“”‘’]+$/g;

export function normalizePassword(input: string): string {
  return input.replace(EDGE, '').replace(/\s+/g, ' ').toUpperCase();
}

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** SHA-256 hex of the normalized password. */
export function hashPassword(input: string): Promise<string> {
  return sha256Hex(normalizePassword(input));
}

/** Level whose password hashes to `hash`, used to hand clearance over in the URL when storage is blocked. */
export function levelForHash(hash: string, hashes: Record<Level, string> = PASSWORD_HASHES): Level | null {
  return LEVELS.find((l) => hashes[l] === hash) ?? null;
}

export async function levelForPassword(
  input: string,
  hashes: Record<Level, string> = PASSWORD_HASHES,
): Promise<Level | null> {
  if (!normalizePassword(input)) return null;
  const hash = await hashPassword(input);
  if (hash === TEMP_BOARD_HASH) return 'BOARD';
  return levelForHash(hash, hashes);
}
