import { describe, it, expect } from 'vitest';
import { canRead, normalizePassword, levelForPassword, rank, hashPassword, levelForHash } from '../../src/lib/clearance';

describe('rank and canRead', () => {
  it('orders levels', () => {
    expect([rank('CREW'), rank('OFFICER'), rank('BOARD')]).toEqual([1, 2, 3]);
  });
  it('allows reading at or below the reached level', () => {
    expect(canRead('OFFICER', 'CREW')).toBe(true);
    expect(canRead('OFFICER', 'OFFICER')).toBe(true);
  });
  it('blocks reading above the reached level', () => {
    expect(canRead('CREW', 'BOARD')).toBe(false);
  });
  it('blocks everything without clearance', () => {
    expect(canRead(null, 'CREW')).toBe(false);
  });
});

describe('normalizePassword', () => {
  it('trims, collapses spaces and uppercases', () => {
    expect(normalizePassword('  at  any cost ')).toBe('AT ANY COST');
  });
  it('forgives punctuation and quotes copied around the phrase', () => {
    expect(normalizePassword('at any cost.')).toBe('AT ANY COST');
    expect(normalizePassword('“Deviation”')).toBe('DEVIATION');
    expect(normalizePassword(' "bennu-101955", ')).toBe('BENNU-101955');
  });
  it('keeps the dash inside a phrase', () => {
    expect(normalizePassword('bennu-101955')).toBe('BENNU-101955');
    expect(normalizePassword('bennu 101955')).not.toBe('BENNU-101955');
  });
});

describe('levelForPassword', () => {
  it('accepts the CREW password regardless of case and spaces', async () => {
    expect(await levelForPassword('  bennu-101955 ')).toBe('CREW');
  });
  it('accepts the OFFICER and BOARD passwords', async () => {
    expect(await levelForPassword('deviation')).toBe('OFFICER');
    expect(await levelForPassword('At any cost')).toBe('BOARD');
  });
  it('rejects a wrong password', async () => {
    expect(await levelForPassword('wrong')).toBeNull();
  });
  it('rejects an empty password', async () => {
    expect(await levelForPassword('   ')).toBeNull();
  });
});

describe('hash hand-off', () => {
  it('maps a password hash back to its level', async () => {
    const hash = await hashPassword(' Deviation ');
    expect(levelForHash(hash)).toBe('OFFICER');
  });
  it('rejects an unknown hash', () => {
    expect(levelForHash('abc')).toBeNull();
  });
});
