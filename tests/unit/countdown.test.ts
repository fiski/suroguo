import { describe, it, expect } from 'vitest';
import { countdown, DEPARTURE } from '../../src/lib/countdown';

describe('countdown', () => {
  it('targets the Voyage 2030 departure', () => {
    expect(DEPARTURE.toISOString()).toBe('2030-09-01T00:00:00.000Z');
  });
  it('counts the last second', () => {
    expect(countdown(new Date('2030-08-31T23:59:59Z'))).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 1, departed: false });
  });
  it('is departed at the moment of departure', () => {
    expect(countdown(new Date('2030-09-01T00:00:00Z')).departed).toBe(true);
  });
  it('never goes negative after departure', () => {
    expect(countdown(new Date('2031-01-01T00:00:00Z'))).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, departed: true });
  });
  it('counts whole days across a leap year', () => {
    expect(countdown(new Date('2027-09-01T00:00:00Z')).days).toBe(1096);
  });
});
