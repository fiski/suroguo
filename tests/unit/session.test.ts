import { describe, it, expect, beforeEach } from 'vitest';
import { getReached, raiseReached, STORAGE_KEY, _resetMemory } from '../../src/lib/session';

class MemoryStorage {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}
const throwing = {
  getItem() { throw new Error('blocked'); },
  setItem() { throw new Error('blocked'); },
};

beforeEach(() => _resetMemory());

describe('session', () => {
  it('stores and reads the reached level', () => {
    const s = new MemoryStorage() as unknown as Storage;
    raiseReached(s, 'CREW');
    expect(getReached(s)).toBe('CREW');
  });
  it('never lowers the reached level', () => {
    const s = new MemoryStorage() as unknown as Storage;
    raiseReached(s, 'BOARD');
    expect(raiseReached(s, 'CREW')).toBe('BOARD');
    expect(getReached(s)).toBe('BOARD');
  });
  it('falls back to memory when storage throws', () => {
    const s = throwing as unknown as Storage;
    expect(raiseReached(s, 'CREW')).toBe('CREW');
    expect(getReached(s)).toBe('CREW');
  });
  it('works with no storage at all', () => {
    expect(raiseReached(null, 'OFFICER')).toBe('OFFICER');
    expect(getReached(null)).toBe('OFFICER');
  });
  it('ignores a garbage stored value', () => {
    const s = new MemoryStorage();
    s.setItem(STORAGE_KEY, 'ADMIN');
    expect(getReached(s as unknown as Storage)).toBeNull();
  });
});
