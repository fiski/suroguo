// Survey target 09: the candidate surveyed down to the metre (the corporate page's survey section and the v2
// missions console). The point cloud lives in src/scripts/survey-grid.ts.

export const SURVEY_ID = 'survey-09';

export const SURVEY = {
  name: 'Survey target 09',
  label: 'Candidate',
  readout: [
    { label: 'Designation', value: 'Survey target 09 / Candidate' },
    { label: 'Length', value: '5.1 km' },
    { label: 'Status', value: 'Surveyed' },
    { label: 'RA', value: '14h 29m 43s' },
    { label: 'Dec', value: '−62° 40′ 46″' },
  ],
  claims: [
    'Our survey teams map each target to the metre before a single crew member leaves Earth.',
    'Nothing is left to chance, because the people we send are the most valuable thing we have.',
  ],
  /** the keyword strip: survey cell, mass, composition */
  cells: { count: 14208, size: '50 × 50 m', text: '50 × 50 m of surface. 14,208 cells, every one mapped.' },
  mass: '2.0 × 10¹⁰ tonnes, estimated cell by cell, to ±3%.',
  composition: [
    { name: 'nickel-iron', pct: 31 },
    { name: 'carbon', pct: 12 },
    { name: 'water ice', pct: 8 },
  ],
} as const;

const list = SURVEY.composition.map((c) => `${c.name} ${c.pct}%`).join(', ');
/** "Nickel-iron 31%, carbon 12%, water ice 8%." */
export const compositionText = list[0].toUpperCase() + list.slice(1) + '.';
