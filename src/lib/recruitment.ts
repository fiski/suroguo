/**
 * The recruitment board on the v2 desktop: one seat per crew place, the open ones one per open role, so the board
 * and the careers tile always agree. Seats are laid out in rows of COLS.
 */
import { ROLES } from './roles';

export const CREW = 48;
export const COLS = 12;

const touches = (a: number, b: number) =>
  Math.abs(a - b) === COLS || (Math.abs(a - b) === 1 && Math.floor(a / COLS) === Math.floor(b / COLS));

/** `open` seats out of `total`, spread over the board and never touching another (side by side or stacked). */
export function openSeats(total: number, open: number): number[] {
  const out: number[] = [];
  const stride = 17; // coprime with 48, so the walk visits every seat
  for (let k = 0, i = 5; k < total && out.length < open; k++, i = (i + stride) % total) {
    if (!out.some((j) => touches(i, j))) out.push(i);
  }
  return out.sort((a, b) => a - b);
}

/** Every seat, open or taken, with its place (0..1) in the scattered order the board switches on in. */
export function seats(): { open: boolean; delay: number }[] {
  const open = new Set(openSeats(CREW, ROLES.length));
  return Array.from({ length: CREW }, (_, i) => ({
    open: open.has(i),
    delay: ((i * 29 + 7) % CREW) / (CREW - 1), // 29 is coprime with 48: a fixed shuffle of 0..47
  }));
}
