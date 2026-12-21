import { LEVELS, type Level } from './levels';

/**
 * Barrel distortion as a displacement map for SVG feDisplacementMap.
 * Each output pixel samples the source at uv * (1 + k * r²) (uv in [-1, 1]), so the picture bulges like
 * the face of a tube and the corners fall away. Returned as RGBA bytes (R = x shift, G = y shift,
 * 128 = none) plus the `scale` the filter must use for those bytes to mean pixels.
 */
export function barrelMap(width: number, height: number, k: number, outWidth = width, outHeight = height) {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  // Largest shift is at the corners: uv = ±1, r² = 2, so k * 2 * half-size.
  const maxShift = Math.max(k * 2 * (outWidth / 2), k * 2 * (outHeight / 2));
  const scale = Math.max(1, Math.ceil(maxShift * 2 + 2));
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = ((y + 0.5) / h) * 2 - 1;
    for (let x = 0; x < w; x++) {
      const u = ((x + 0.5) / w) * 2 - 1;
      const r2 = u * u + v * v;
      const dx = u * k * r2 * (outWidth / 2);
      const dy = v * k * r2 * (outHeight / 2);
      const i = (y * w + x) * 4;
      data[i] = Math.round(128 + (dx / scale) * 255);
      data[i + 1] = Math.round(128 + (dy / scale) * 255);
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }
  return { data, width: w, height: h, scale };
}

/** How much of a hit is left at progress t (0 → 1): a fast, eased fall to nothing. */
export function decay(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return (1 - c) * (1 - c);
}

/** Cells lit on the three-cell clearance meter (the "battery" in the HUD). */
export function meterCells(level: Level | null): number {
  return level ? LEVELS.indexOf(level) + 1 : 0;
}

/** HUD date: day and month of the visitor's clock, in-world year. DD.MM.YYYY */
export function hudDate(now: Date, year = 2027): string {
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}.${year}`;
}

export function hudTime(now: Date): string {
  return [now.getHours(), now.getMinutes(), now.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
}
