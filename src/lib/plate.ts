/**
 * Instrument "captures" printed on each archive record: a contour plot of the target body,
 * dashed signal traces on a 0–50 scale and a hex dump of the record. Seeded by the record id,
 * so every record always gets the same plate.
 */

export function seed(text: string): () => number {
  let h = 1779033703 ^ text.length;
  for (const ch of text) {
    h = Math.imul(h ^ ch.charCodeAt(0), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n: number) => (Math.round(n * 10) / 10).toString();

/**
 * Nested closed contours of an elongated, tilted body, centred on (cx, cy).
 * Outer contours wander more, like the faint isophotes of a radio map.
 */
export function contours(id: string, cx: number, cy: number, size: number, levels = 8): string[] {
  const rnd = seed(`contour:${id}`);
  const tilt = -0.5 - rnd() * 0.5; // radians, leaning up to the right
  const elong = 2.2 + rnd() * 1.6;
  const harmonics = Array.from({ length: 4 }, (_, i) => ({ n: i + 2, amp: 0.04 + rnd() * 0.08, phase: rnd() * Math.PI * 2 }));
  const out: string[] = [];
  for (let l = 0; l < levels; l++) {
    const s = 1 - l / levels; // 1 outermost
    const wobble = 0.4 + s * 1.2;
    const pts: string[] = [];
    const steps = 72;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      let r = 1;
      for (const h of harmonics) r += h.amp * wobble * Math.sin(h.n * a + h.phase + l * 0.3);
      const x = Math.cos(a) * r * s * size;
      const y = (Math.sin(a) * r * s * size) / elong;
      const rx = cx + x * Math.cos(tilt) - y * Math.sin(tilt);
      const ry = cy + x * Math.sin(tilt) + y * Math.cos(tilt);
      pts.push(`${f(rx)} ${f(ry)}`);
    }
    out.push(`M${pts.join('L')}Z`);
  }
  return out;
}

export interface Traces {
  /** SVG path data, one per trace */
  paths: string[];
  /** x where the traces stop moving and hold flat */
  marker: number;
}

/** Dashed traces across [x0, x1] about baseline y0 that swing, cross, then settle flat after a marker. */
export function traces(id: string, x0: number, x1: number, y0: number, amp: number, count = 3): Traces {
  const rnd = seed(`trace:${id}`);
  const marker = x0 + (x1 - x0) * (0.55 + rnd() * 0.2);
  const paths: string[] = [];
  for (let c = 0; c < count; c++) {
    const freq = 0.8 + rnd() * 1.4;
    const phase = rnd() * Math.PI * 2;
    const a = amp * (0.35 + rnd() * 0.65);
    const settle = (rnd() * 2 - 1) * amp * 0.9;
    const pts: string[] = [];
    const steps = 80;
    for (let i = 0; i <= steps; i++) {
      const x = x0 + ((x1 - x0) * i) / steps;
      let y: number;
      if (x <= marker) {
        const t = (x - x0) / (marker - x0);
        const swing = Math.sin(t * Math.PI * freq + phase) * a * (1 - t);
        y = y0 + swing + settle * (t * t * (3 - 2 * t));
      } else {
        y = y0 + settle;
      }
      pts.push(`${f(x)} ${f(y)}`);
    }
    paths.push(`M${pts.join('L')}`);
  }
  return { paths, marker };
}

/** Rows of two-digit uppercase hex for the UTF-8 bytes of `text`, cycled to fill every row. */
export function hexRows(text: string, perRow = 32, rows = 4): string[] {
  const bytes = [...new TextEncoder().encode(text || ' ')];
  const out: string[] = [];
  for (let r = 0; r < rows; r++) {
    const row: string[] = [];
    for (let c = 0; c < perRow; c++) row.push(bytes[(r * perRow + c) % bytes.length].toString(16).toUpperCase().padStart(2, '0'));
    out.push(row.join(' '));
  }
  return out;
}
