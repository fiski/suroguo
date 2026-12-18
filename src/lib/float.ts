/** Offsets that make the hero asteroid float, added to its framed rest pose. Units: model units (rock = 2 long), radians. */
export interface FloatPose {
  x: number;
  y: number;
  /** toward the camera: a slow breathing in size */
  z: number;
  /** steady roll about the rock's long axis */
  roll: number;
  /** wobble of the diagonal */
  tilt: number;
  /** slight turn left/right */
  yaw: number;
}

/** Roll speed about the long axis, rad/s (≈ 1.4°/s). */
const ROLL = 0.025;

/**
 * The float at `t` seconds of rendered time. Every offset is 0 at t = 0, so the live canvas starts on the
 * still image's pose. Periods are long and out of step (≈ 11–27 s), so the drift never visibly repeats.
 */
export function floatPose(t: number): FloatPose {
  const s = (period: number) => Math.sin((2 * Math.PI * t) / period);
  return {
    x: 0.018 * s(13),
    y: 0.024 * s(11),
    z: 0.03 * s(17),
    roll: ROLL * t,
    tilt: 0.018 * s(19),
    yaw: 0.024 * s(23),
  };
}
