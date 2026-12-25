/**
 * The Recital: Suroguo's suitability test (public page /recital; what it really measures is in the archive,
 * recital-protocol.md). The examiner reads a line; the subject repeats its last word. The first CALIBRATION
 * lines set the subject's baseline; every later answer is scored only on the time to the first keystroke.
 */

/** The close of Tennyson's "Ulysses" (1842, public domain). */
export const STANZA: readonly string[] = [
  'Tho’ much is taken, much abides; and tho’',
  'We are not now that strength which in old days',
  'Moved earth and heaven, that which we are, we are;',
  'One equal temper of heroic hearts,',
  'Made weak by time and fate, but strong in will',
  'To strive, to seek, to find, and not to yield.',
];

export interface Prompt { line: string; word: string }

export const PROMPTS: readonly Prompt[] = [
  { line: 'Voyage 2030 leaves on schedule. Strive.', word: 'Strive' },
  { line: 'Come, my friends, ’tis not too late to seek a newer world. Seek.', word: 'Seek' },
  { line: 'Ryugu has kept its water for four billion years. Find.', word: 'Find' },
  { line: 'Think of the house you grew up in. Taken.', word: 'Taken' },
  { line: 'Who will be waiting when you come home? Abides.', word: 'Abides' },
  { line: 'Have you ever asked how long a contract lasts? Will.', word: 'Will' },
  { line: 'One message home each fortnight. Temper.', word: 'Temper' },
  { line: 'The schedule moves. You are still outside. Hearts.', word: 'Hearts' },
  { line: 'What do you owe the people who sent you? Yield.', word: 'Yield' },
  { line: 'Not to yield.', word: 'Not to yield' },
];

/** How many opening prompts set the baseline (scored as calibration, never as deviations). */
export const CALIBRATION = 3;
/** Deviations a subject may have and still be within baseline. */
export const TOLERANCE = 1;

const EDGE = /^[\s.,;:!?"'“”‘’]+|[\s.,;:!?"'“”‘’]+$/g;

export function normalizeResponse(input: string): string {
  return input.replace(EDGE, '').replace(/\s+/g, ' ').toUpperCase();
}

export interface Answer { given: string; latencyMs: number }
export type Mark = 'calibration' | 'within' | 'off';
export interface Result {
  baselineMs: number;
  marks: Mark[];
  deviations: number;
  measured: number;
  recalled: number;
  within: boolean;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** An answer is slow when it starts later than both 1.75 × baseline and baseline + 700 ms. */
export function isSlow(latencyMs: number, baselineMs: number): boolean {
  return latencyMs > Math.max(baselineMs * 1.75, baselineMs + 700);
}

export function scoreRecital(answers: Answer[], prompts: readonly Prompt[] = PROMPTS): Result {
  const baselineMs = median(answers.slice(0, CALIBRATION).map((a) => a.latencyMs));
  const right = answers.map((a, i) => normalizeResponse(a.given) === normalizeResponse(prompts[i].word));
  const marks: Mark[] = answers.map((a, i) =>
    i < CALIBRATION ? 'calibration' : right[i] && !isSlow(a.latencyMs, baselineMs) ? 'within' : 'off',
  );
  const deviations = marks.filter((m) => m === 'off').length;
  return {
    baselineMs,
    marks,
    deviations,
    measured: answers.length - CALIBRATION,
    recalled: right.filter(Boolean).length,
    within: deviations <= TOLERANCE,
  };
}

/** What the sign-up form shows about a visitor's Recital. Kept only in their own browser. */
export interface SavedRecital { within: boolean; baselineMs: number; deviations: number; measured: number }

export const RECITAL_KEY = 'suroguo.recital';
/** Fired on window when a Recital is saved, for whatever shows the result (the v2 desktop's Recital panel). */
export const RECITAL_EVENT = 'suroguo:recital';

export function saveRecital(storage: Storage | null, r: SavedRecital): void {
  const { within, baselineMs, deviations, measured } = r;
  try {
    storage?.setItem(RECITAL_KEY, JSON.stringify({ within, baselineMs, deviations, measured }));
  } catch {
    /* storage blocked: the form simply won't know */
  }
}

export function loadRecital(storage: Storage | null): SavedRecital | null {
  try {
    const v = JSON.parse(storage?.getItem(RECITAL_KEY) ?? 'null');
    const ok = v && typeof v.within === 'boolean' && [v.baselineMs, v.deviations, v.measured].every(Number.isFinite);
    return ok ? { within: v.within, baselineMs: v.baselineMs, deviations: v.deviations, measured: v.measured } : null;
  } catch {
    return null;
  }
}
