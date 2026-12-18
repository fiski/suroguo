/**
 * Content of /operations ("Opening Bennu"): the five stage documents, the cinematic lines between them and the
 * facts row. Numbers are fiction consistent with the rest of the site (Bennu ≈ 490 m, crew 48, departs 2030-09-01).
 * Rule: no stay length and no promise of return anywhere on the page.
 */
export interface Stage {
  id: 'survey' | 'landing' | 'extraction' | 'processing' | 'depot';
  n: string;
  title: string;
  sentence: string;
  dots: { total: number; filled: number; label: string };
  spec: { label: string; value: string }[];
  roles: string[];
}

export const STAGES: readonly Stage[] = [
  {
    id: 'survey', n: '01', title: 'Survey',
    sentence: 'We map every 5 × 5 m of Bennu’s surface before anyone leaves Earth.',
    dots: { total: 120, filled: 120, label: '31,200 / 31,200 cells' },
    spec: [{ label: 'Cell', value: '5 × 5 m' }, { label: 'Source', value: 'OSIRIS-REx laser altimetry' }],
    roles: ['survey-geologist'],
  },
  {
    id: 'landing', n: '02', title: 'Landing',
    sentence: 'The surface station anchors at the equatorial ridge, where the ground is firmest.',
    dots: { total: 48, filled: 48, label: '48 crew' },
    spec: [{ label: 'Site', value: 'Equatorial ridge' }, { label: 'Crew', value: '48' }],
    roles: ['systems-engineer', 'medical-officer'],
  },
  {
    id: 'extraction', n: '03', title: 'Extraction',
    sentence: 'We lift loose regolith, not mountains: 412 tonnes a day.',
    dots: { total: 100, filled: 82, label: '412 / 500 t per day' },
    spec: [{ label: 'Output', value: '412 t / day' }, { label: 'Line capacity', value: '500 t / day' }],
    roles: ['extraction-technician'],
  },
  {
    id: 'processing', n: '04', title: 'Processing',
    sentence: 'Water in the rock becomes drinking water, air and rocket fuel.',
    dots: { total: 100, filled: 8, label: '8% water by mass' },
    spec: [{ label: 'Water', value: '8% by mass' }, { label: 'Products', value: 'H₂O · O₂ · H₂' }],
    roles: ['systems-engineer'],
  },
  {
    id: 'depot', n: '05', title: 'Depot',
    sentence: 'Bennu becomes a fuel depot: every crew after you leaves Earth lighter.',
    dots: { total: 120, filled: 120, label: '1,200 t / yr' },
    spec: [{ label: 'Shipped', value: '1,200 t fuel / yr' }, { label: 'To', value: 'Earth orbit' }],
    roles: ['extraction-technician', 'survey-geologist'],
  },
];

/** Line i sits between stage i and stage i + 1. */
export const LINES: readonly string[] = [
  'Every tonne we lift is a tonne Earth keeps.',
  'Forty-eight people. One ridge. The first lights on another world.',
  'Nothing here is wasted, least of all the people.',
  'The road to the planets starts with a fuel stop.',
];

export const FACTS: readonly { label: string; value: string }[] = [
  { label: 'Diameter', value: '490 m' },
  { label: 'Mass', value: '7.3 × 10⁷ t' },
  { label: 'Crew', value: '48' },
  { label: 'Departs', value: '01.09.2030' },
];

/**
 * Index of the last stage whose document top has reached `mid` (viewport px); 0 before the first one arrives,
 * so the scene shows stage 1 until then.
 */
export function activeStage(tops: readonly number[], mid: number): number {
  let i = 0;
  tops.forEach((t, k) => { if (t <= mid) i = k; });
  return i;
}
