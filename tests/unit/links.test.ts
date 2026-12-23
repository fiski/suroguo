import { describe, it, expect } from 'vitest';
import { tokens, shares } from '../../src/lib/links';

describe('links', () => {
  it('splits tokens on any whitespace', () => {
    expect(tokens(' section:missions   mission:ryugu ')).toEqual(['section:missions', 'mission:ryugu']);
    expect(tokens(null)).toEqual([]);
  });
  it('shares when one token matches', () => {
    expect(shares('section:missions mission:ryugu', 'mission:ryugu')).toBe(true);
    expect(shares('section:missions', 'section:operations mission:bennu')).toBe(false);
    expect(shares('', 'section:about')).toBe(false);
  });
});
