import { describe, expect, it } from 'vitest';
import { floatPose } from '../../src/lib/float';

describe('floatPose', () => {
  it('starts exactly at the rest pose, so the still and the live canvas line up', () => {
    const p = floatPose(0);
    for (const v of Object.values(p)) expect(v).toBeCloseTo(0, 12);
  });

  it('stays a gentle float: small offsets over ten minutes', () => {
    for (let t = 0; t <= 600; t += 0.25) {
      const p = floatPose(t);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(p.y)).toBeLessThanOrEqual(0.025);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(0.03);
      expect(Math.abs(p.tilt)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(p.yaw)).toBeLessThanOrEqual(0.025);
    }
  });

  it('rolls steadily about the long axis at 0.025 rad/s', () => {
    expect(floatPose(10).roll).toBeCloseTo(0.25, 6);
    expect(floatPose(100).roll).toBeCloseTo(2.5, 6);
  });

  it('visibly drifts: the position moves within a few seconds', () => {
    const a = floatPose(1), b = floatPose(4);
    expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)).toBeGreaterThan(0.006);
  });
});
