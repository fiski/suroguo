import type { Level } from './levels';

export interface TimelineEvent { id: string; date: string; title: string; text: string }
export interface MissionLike { id: string; data: { timeline: TimelineEvent[] } }
export interface DocLike {
  id: string;
  data: { date: string; clearance: Level; mission?: { id: string }; event?: string };
}

export interface DocFilter { mission?: string; year?: string; clearance?: Level }

/** Returns human-readable problems with archive → mission/event links. Empty means OK. */
export function checkLoreLinks(missions: MissionLike[], docs: DocLike[]): string[] {
  const byId = new Map(missions.map((m) => [m.id, m]));
  const errors: string[] = [];
  for (const d of docs) {
    const missionId = d.data.mission?.id;
    const mission = missionId ? byId.get(missionId) : undefined;
    if (missionId && !mission) errors.push(`${d.id}: unknown mission "${missionId}"`);
    if (d.data.event) {
      if (!missionId) errors.push(`${d.id}: event "${d.data.event}" set without a mission`);
      else if (mission && !mission.data.timeline.some((e) => e.id === d.data.event)) {
        errors.push(`${d.id}: event "${d.data.event}" not in ${missionId} timeline`);
      }
    }
  }
  return errors;
}

export function filterDocs<T extends DocLike>(docs: T[], f: DocFilter): T[] {
  return docs.filter(
    (d) =>
      (!f.mission || d.data.mission?.id === f.mission) &&
      (!f.year || d.data.date.startsWith(f.year)) &&
      (!f.clearance || d.data.clearance === f.clearance),
  );
}

export function sortDocs<T extends DocLike>(docs: T[]): T[] {
  return [...docs].sort((a, b) => b.data.date.localeCompare(a.data.date));
}

/** In-world document number, e.g. SMC-2027-0412. Stable per document id. */
export function docNumber(id: string, date: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `SMC-${date.slice(0, 4)}-${String(h % 10000).padStart(4, '0')}`;
}
