// The People window's cast (src/components/v2/PeopleConsole.astro): the board and executive team, the directory
// grouped by office, and the general enquiries. Phone numbers are from the Swedish range set aside for fiction
// (070-174 06 05 to 070-174 06 99) and emails are on suroguo.example, so nothing here reaches a real person.

export type OfficeId = 'board' | 'missions' | 'kanna' | 'welfare' | 'press';
export interface Office { id: OfficeId; label: string }
export interface Person {
  id: string;
  name: string;
  title: string;
  office: OfficeId;
  based: string;
  email?: string;
  phone?: string;
  /** year of birth, board and executive only, as an annual report lists it */
  born?: number;
  /** year the post was taken, where the card says so */
  since?: number;
  /** a portrait image; without one the card draws the dotted bust */
  portrait?: string;
}

export const OFFICES: readonly Office[] = [
  { id: 'board', label: 'Board & executive' },
  { id: 'missions', label: 'Missions' },
  { id: 'kanna', label: 'Kanna station' },
  { id: 'welfare', label: 'Crew welfare' },
  { id: 'press', label: 'Press & investors' },
];

const at = (local: string) => `${local}@suroguo.example`;

export const PEOPLE: readonly Person[] = [
  { id: 'kenji-moriyama', name: 'Kenji Moriyama', title: 'Chair of the Board', office: 'board', based: 'Stockholm', born: 1959, since: 2019 },
  { id: 'mei-ling-chao', name: 'Dr. Mei-Ling Chao', title: 'Chief Executive Officer', office: 'board', based: 'Stockholm', born: 1968, email: at('m.chao') },
  { id: 'henrik-sjoberg', name: 'Henrik Sjöberg', title: 'Chief Operating Officer', office: 'board', based: 'Stockholm', born: 1963, email: at('h.sjoberg') },
  { id: 'ji-hoon-park', name: 'Ji-hoon Park', title: 'Chief Financial Officer', office: 'board', based: 'Stockholm', born: 1971, email: at('j.park') },
  { id: 'ilse-varga', name: 'Ilse Varga', title: 'Station Commander, Kanna', office: 'board', based: 'Kanna', born: 1979, email: at('i.varga') },
  { id: 'catherine-dunmore', name: 'Catherine Dunmore', title: 'Corporate Secretary', office: 'board', based: 'Stockholm', born: 1967, email: at('c.dunmore') },
  { id: 'amaru-quispe', name: 'Amaru Quispe', title: 'Lead Geologist, Bennu survey', office: 'missions', based: 'Kanna', email: at('a.quispe'), phone: '+46 70 174 06 41' },
  { id: 'sora-nakagawa', name: 'Sora Nakagawa', title: 'Mission Director, Ryugu', office: 'missions', based: 'Stockholm', email: at('s.nakagawa'), phone: '+46 70 174 06 42' },
  { id: 'elif-brandt', name: 'Elif Brandt', title: 'Medical Officer', office: 'kanna', based: 'Kanna', email: at('e.brandt'), phone: '+46 70 174 06 32' },
  { id: 'tomas-ferreira', name: 'Tomas Ferreira', title: 'Safety Officer', office: 'kanna', based: 'Kanna', email: at('t.ferreira'), phone: '+46 70 174 06 33' },
  { id: 'hanne-okafor', name: 'Hanne Okafor', title: 'Director of Crew Welfare', office: 'welfare', based: 'Stockholm', email: at('h.okafor'), phone: '+46 70 174 06 51' },
  { id: 'sofia-lindqvist', name: 'Sofia Lindqvist', title: 'Head of Communications', office: 'press', based: 'Stockholm', email: at('press'), phone: '+46 70 174 06 61' },
];

/** the Swedish numbers reserved for fiction, written the way this site writes them */
export const FICTION_PHONE = /^\+46 70 174 06 (0[5-9]|[1-9]\d)$/;

export function telHref(phone: string): string {
  return `tel:${phone.replace(/\s+/g, '')}`;
}

const mail = (local: string) => ({ value: at(local), href: `mailto:${at(local)}` });
const SWITCHBOARD = '+46 70 174 06 05';

export const ENQUIRIES: readonly { label: string; value: string; href: string }[] = [
  { label: 'General', ...mail('contact') },
  { label: 'Press', ...mail('press') },
  { label: 'Recruitment', ...mail('crew') },
  { label: 'Switchboard', value: SWITCHBOARD, href: telHref(SWITCHBOARD) },
];

export function inOffice(office: OfficeId): Person[] {
  return PEOPLE.filter((p) => p.office === office);
}
