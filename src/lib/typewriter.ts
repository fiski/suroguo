/** The lines under the home headline, typed, held and cleared in turn. The first one ships in the HTML. */
export const HERO_LINES: readonly string[] = [
  'Recruiting starts now.',
  'Forty-eight places.',
  'One asteroid.',
  'Leaving September 2030.',
];

/**
 * Every text shown on the way from `from` to `to`: delete one letter at a time down to empty,
 * then type one at a time up to `to`. Excludes `from`, ends with `to`.
 */
export function typeFrames(from: string, to: string): string[] {
  const frames: string[] = [];
  for (let n = from.length - 1; n >= 0; n--) frames.push(from.slice(0, n));
  for (let n = 1; n <= to.length; n++) frames.push(to.slice(0, n));
  return frames;
}
