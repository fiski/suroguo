import { LEVELS, type Level } from './levels';
import { PASSWORD_HASHES } from '../config/passwords';

export function rank(level: Level): number {
  return LEVELS.indexOf(level) + 1;
}

export function canRead(reached: Level | null, doc: Level): boolean {
  return reached !== null && rank(reached) >= rank(doc);
}

export function normalizePassword(input: string): string {
  return input.trim().replace(/\s+/g, ' ').toUpperCase();
}

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function levelForPassword(
  input: string,
  hashes: Record<Level, string> = PASSWORD_HASHES,
): Promise<Level | null> {
  const normalized = normalizePassword(input);
  if (!normalized) return null;
  const hash = await sha256Hex(normalized);
  return LEVELS.find((l) => hashes[l] === hash) ?? null;
}
