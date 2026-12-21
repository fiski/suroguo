/**
 * Geometry and clock for the orbit chart (src/components/OrbitDiagram.astro). Shared by the static render and the
 * live animation so both place every body the same way. Heliocentric, ecliptic plane, distances to scale.
 * Angles are in degrees in SVG space (y points down), so bodies move with increasing angle.
 */
export type Pt = { x: number; y: number };

// the frame holds the whole system out to Jupiter's orbit
export const W = 1440, H = 1120;
export const S: Pt = { x: 720, y: 560 };   // the Sun
export const AU = 100;                       // px per astronomical unit
export const deg = Math.PI / 180;
export const polar = (au: number, a: number): Pt => ({ x: S.x + au * AU * Math.cos(a * deg), y: S.y + au * AU * Math.sin(a * deg) });

/** Orbital period in days for a circular orbit of the given radius (Kepler's third law). */
export const YEAR = 365.25;
export const period = (au: number) => YEAR * au ** 1.5;

// Voyage 2030: Hohmann transfer, periapsis at Earth (1 AU), apoapsis at target 09 (3 AU)
export const R1 = 1, R2 = 3;
export const EARTH_A = 165;                 // Earth's angle on departure day
export const TARGET_A = EARTH_A + 180;      // where the target is met, opposite the departure point
export const DAYS = 517;                    // half the transfer orbit's period
export const MARS = { au: 1.52, a0: 128 };
export const JUPITER = { au: 5.2, a0: -26 };

const a = ((R1 + R2) / 2) * AU, e = (R2 - R1) / (R2 + R1), b = a * Math.sqrt(1 - e * e);
const peri = { x: Math.cos(EARTH_A * deg), y: Math.sin(EARTH_A * deg) };
const side = { x: -peri.y, y: peri.x };     // the half of the ellipse the craft flies

/** A point on the transfer ellipse by eccentric anomaly E (0 at Earth, pi at the target). */
export const onTransfer = (E: number): Pt => {
  const px = a * (Math.cos(E) - e), py = b * Math.sin(E);
  return { x: S.x + px * peri.x + py * side.x, y: S.y + px * peri.y + py * side.y };
};

/** Eccentric anomaly on a given day of flight: solves Kepler's equation M = E - e sin E. */
export const anomalyAt = (day: number) => {
  const M = (Math.min(Math.max(day, 0), DAYS) / DAYS) * Math.PI;
  let E = M;
  for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  return E;
};

export const f = (n: number) => n.toFixed(1);

/** The flown part of the transfer, from departure up to eccentric anomaly E. */
export const transferPath = (E: number) => {
  const pts: Pt[] = [];
  const n = Math.ceil((E / Math.PI) * 120);
  for (let i = 0; i < n; i++) pts.push(onTransfer((i / 120) * Math.PI));
  pts.push(onTransfer(E));
  return pts.map((p, i) => `${i ? 'L' : 'M'}${f(p.x)} ${f(p.y)}`).join('');
};

export const earthAt = (day: number) => EARTH_A + (360 * day) / period(R1);
export const targetAt = (day: number) => TARGET_A - (360 * (DAYS - day)) / period(R2);

/**
 * A moving body's label sits just outside its orbit and swings round with it, so it never covers the Sun's side.
 * `shift` is the CSS translate that keeps the text growing away from the body.
 */
export const bodyLabelAt = (au: number, angle: number, gap = 0.3) => {
  const c = Math.cos(angle * deg), s = Math.sin(angle * deg);
  return {
    anchor: polar(au + gap, angle),
    lead: [polar(au + 0.09, angle), polar(au + gap - 0.08, angle)] as const,
    shift: `translate(${f(-50 * (1 - c))}%,${f(-50 * (1 - s))}%)`,
    align: c < 0 ? 'right' : 'left',
  };
};

/** Calendar date on a given day of flight; departure is 01.09.2030. */
const DEPARTURE = Date.UTC(2030, 8, 1);
export const dateAt = (day: number) => {
  const d = new Date(DEPARTURE + Math.round(day) * 86400000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;
};
