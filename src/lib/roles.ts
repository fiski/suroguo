export interface Role { id: string; title: string; place: string; text: string }

export const ROLES: Role[] = [
  { id: 'extraction-technician', title: 'Extraction Technician', place: 'Bennu surface station', text: 'Operate and maintain the regolith extraction line. You will be among the first people to work the surface of another world.' },
  { id: 'eva-specialist', title: 'EVA Specialist', place: 'Station Kanna, Ryugu', text: 'Inspect anchors, hulls and lines outside the station. Calm hands and a steady mind matter more than experience.' },
  { id: 'medical-officer', title: 'Medical Officer', place: 'Voyage 2030', text: 'Responsible for the health of forty-eight crew over a multi-year deployment, eleven light-minutes from the nearest hospital.' },
  { id: 'systems-engineer', title: 'Life Support Engineer', place: 'Bennu surface station', text: 'Keep the air, water and heat running. Every life on the station depends on your work every minute of every day.' },
  { id: 'survey-geologist', title: 'Survey Geologist', place: 'Voyage 2030', text: 'Map deposits, verify yield estimates and choose where we dig next. Your numbers shape the mission.' },
];
