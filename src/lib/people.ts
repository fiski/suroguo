// The People window's cast (src/components/v2/PeopleConsole.astro): the board and executive team and the directory
// grouped by office. No contact details: each person carries a staff ID in the house numbering (SMC-<year joined>-
// <hire number>, like the crew file and the archive's document numbers), numbered in the order people joined. Join
// years never fall after a document the person wrote in the archive.

export type OfficeId = 'board' | 'missions' | 'kanna' | 'welfare' | 'press';
export interface Office { id: OfficeId; label: string }
export interface Person {
  id: string;
  name: string;
  title: string;
  office: OfficeId;
  /** a country, or Ryugu for Station Kanna's crew; never a town */
  based: string;
  staffId: string;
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

export const PEOPLE: readonly Person[] = [
  { id: 'kenji-moriyama', name: 'Kenji Moriyama', title: 'Chair of the Board', office: 'board', based: 'Sweden', staffId: 'SMC-2019-0001', born: 1959, since: 2019, portrait: '/images/people/kenji-moriyama.svg' },
  { id: 'mei-ling-chao', name: 'Dr. Mei-Ling Chao', title: 'Chief Executive Officer', office: 'board', based: 'Sweden', staffId: 'SMC-2019-0002', born: 1968 },
  { id: 'henrik-sjoberg', name: 'Henrik Sjöberg', title: 'Chief Operating Officer', office: 'board', based: 'Sweden', staffId: 'SMC-2020-0006', born: 1963, portrait: '/images/people/henrik-sjoberg.svg' },
  { id: 'ji-hoon-park', name: 'Ji-hoon Park', title: 'Chief Financial Officer', office: 'board', based: 'Sweden', staffId: 'SMC-2021-0024', born: 1971 },
  { id: 'ilse-varga', name: 'Ilse Varga', title: 'Station Commander, Kanna', office: 'board', based: 'Ryugu', staffId: 'SMC-2024-0112', born: 1979 },
  { id: 'catherine-dunmore', name: 'Catherine Dunmore', title: 'Corporate Secretary', office: 'board', based: 'Sweden', staffId: 'SMC-2020-0009', born: 1967 },
  { id: 'amaru-quispe', name: 'Amaru Quispe', title: 'Lead Geologist, Bennu survey', office: 'missions', based: 'Ryugu', staffId: 'SMC-2022-0057' },
  { id: 'sora-nakagawa', name: 'Sora Nakagawa', title: 'Mission Director, Ryugu', office: 'missions', based: 'Sweden', staffId: 'SMC-2023-0083' },
  { id: 'elif-brandt', name: 'Elif Brandt', title: 'Medical Officer', office: 'kanna', based: 'Ryugu', staffId: 'SMC-2024-0127' },
  { id: 'tomas-ferreira', name: 'Tomas Ferreira', title: 'Safety Officer', office: 'kanna', based: 'Ryugu', staffId: 'SMC-2025-0171' },
  { id: 'hanne-okafor', name: 'Hanne Okafor', title: 'Director of Crew Welfare', office: 'welfare', based: 'Sweden', staffId: 'SMC-2025-0164' },
  { id: 'clara-whitfield', name: 'Clara Whitfield', title: 'Head of Communications', office: 'press', based: 'Sweden', staffId: 'SMC-2023-0091' },
];

export function inOffice(office: OfficeId): Person[] {
  return PEOPLE.filter((p) => p.office === office);
}
