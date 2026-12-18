import { describe, expect, it } from 'vitest';
import { HERO_LINES, typeFrames } from '../../src/lib/typewriter';

describe('HERO_LINES', () => {
  it('are the four hero lines, in order', () => {
    expect(HERO_LINES).toEqual(['Recruiting starts now.', 'Forty-eight places.', 'One asteroid.', 'Leaving September 2030.']);
  });
});

describe('typeFrames', () => {
  it('deletes down to empty, then types up to the target', () => {
    expect(typeFrames('ab', 'xy')).toEqual(['a', '', 'x', 'xy']);
  });
  it('only types when starting empty', () => {
    expect(typeFrames('', 'ab')).toEqual(['a', 'ab']);
  });
  it('only deletes when the target is empty', () => {
    expect(typeFrames('ab', '')).toEqual(['a', '']);
  });
});
