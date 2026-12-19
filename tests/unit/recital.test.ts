import { describe, expect, it } from 'vitest';
import { CALIBRATION, PROMPTS, RECITAL_KEY, loadRecital, normalizeResponse, saveRecital, scoreRecital, type Answer } from '../../src/lib/recital';

const ok = (latencyMs: number, i: number): Answer => ({ given: PROMPTS[i].word, latencyMs });

describe('PROMPTS', () => {
  it('open with three calibration words and close on the last line of the poem', () => {
    expect(PROMPTS.slice(0, CALIBRATION).map((p) => p.word)).toEqual(['Strive', 'Seek', 'Find']);
    expect(PROMPTS.at(-1)?.word).toBe('Not to yield');
  });
  it('every line ends on the word the subject repeats', () => {
    for (const p of PROMPTS) expect(normalizeResponse(p.line).endsWith(normalizeResponse(p.word))).toBe(true);
  });
});

describe('normalizeResponse', () => {
  it('ignores case, spacing and punctuation at the ends', () => {
    expect(normalizeResponse('  yield. ')).toBe('YIELD');
    expect(normalizeResponse('"Not  to yield!"')).toBe('NOT TO YIELD');
  });
});

describe('scoreRecital', () => {
  it('is within baseline when every answer is right and steady', () => {
    const r = scoreRecital(PROMPTS.map((_, i) => ok(800, i)));
    expect(r).toMatchObject({ baselineMs: 800, deviations: 0, measured: PROMPTS.length - CALIBRATION, recalled: PROMPTS.length, within: true });
  });

  it('counts a slow answer as a deviation, but tolerates one', () => {
    const answers = PROMPTS.map((_, i) => ok(800, i));
    answers[5] = ok(3000, 5);
    const r = scoreRecital(answers);
    expect(r.deviations).toBe(1);
    expect(r.marks[5]).toBe('off');
    expect(r.within).toBe(true);
  });

  it('is off baseline after two deviations', () => {
    const answers = PROMPTS.map((_, i) => ok(800, i));
    answers[4] = ok(3000, 4);
    answers[6] = { given: 'Why?', latencyMs: 600 };
    const r = scoreRecital(answers);
    expect(r.deviations).toBe(2);
    expect(r.recalled).toBe(PROMPTS.length - 1);
    expect(r.within).toBe(false);
  });

  it('takes the median of the calibration words as the baseline and never marks them', () => {
    const answers = PROMPTS.map((_, i) => ok(900, i));
    answers[0] = ok(4000, 0);
    answers[1] = ok(600, 1);
    const r = scoreRecital(answers);
    expect(r.baselineMs).toBe(900);
    expect(r.marks.slice(0, CALIBRATION)).toEqual(['calibration', 'calibration', 'calibration']);
  });

  it('allows a fast subject some slack before calling an answer slow', () => {
    const answers = PROMPTS.map((_, i) => ok(300, i));
    answers[3] = ok(950, 3); // under baseline + 700 ms
    expect(scoreRecital(answers).deviations).toBe(0);
  });
});

describe('saved result', () => {
  const store = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage;
  };
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } } as unknown as Storage;

  it('round-trips a result', () => {
    const s = store();
    saveRecital(s, { within: true, baselineMs: 840, deviations: 1, measured: 7 });
    expect(loadRecital(s)).toEqual({ within: true, baselineMs: 840, deviations: 1, measured: 7 });
  });

  it('returns null for nothing, junk, or blocked storage, and never throws', () => {
    expect(loadRecital(store())).toBeNull();
    const s = store();
    s.setItem(RECITAL_KEY, '{"within":"yes"}');
    expect(loadRecital(s)).toBeNull();
    expect(loadRecital(blocked)).toBeNull();
    expect(() => saveRecital(blocked, { within: false, baselineMs: 1, deviations: 2, measured: 7 })).not.toThrow();
    expect(loadRecital(null)).toBeNull();
  });
});
