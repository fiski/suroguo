import { describe, it, expect } from 'vitest';
import { RAMP, lumaToChar, frameToText, gridSize } from '../../src/lib/ascii';

describe('lumaToChar', () => {
  it('maps the ends of the range to the ends of the ramp', () => {
    expect(lumaToChar(0)).toBe(' ');
    expect(lumaToChar(1)).toBe('$');
  });
  it('clamps out-of-range input', () => {
    expect(lumaToChar(-2)).toBe(' ');
    expect(lumaToChar(9)).toBe('$');
  });
  it('shows faint but non-zero light as a dot, like the static fallback', () => {
    expect(lumaToChar(0.01)).toBe('.');
  });
  it('uses the shared ramp', () => {
    expect(RAMP).toBe(' .,:;~i?7ISd$');
  });
});

describe('frameToText', () => {
  it('flips bottom-up WebGL rows so row 0 is the top line', () => {
    expect(frameToText([0, 0, 1, 1], 2, 2)).toBe('$$\n  ');
  });
});

describe('gridSize', () => {
  it('fits whole cells into the box', () => {
    expect(gridSize(960, 400, 8, 16)).toEqual({ cols: 120, rows: 25 });
  });
  it('caps the column count', () => {
    expect(gridSize(5000, 400, 8, 16).cols).toBe(140);
  });
  it('never returns zero', () => {
    expect(gridSize(0, 0, 8, 16)).toEqual({ cols: 1, rows: 1 });
  });
});
