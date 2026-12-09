/**
 * What the full trail-map page lists next to the map: the named runs (joined
 * with the resort's official course names where they match), the lifts, and
 * totals by level. All from the OpenStreetMap runs in public/data/pistes.
 */
import { matchKey, runsForCourse, type Course } from './details';
import { distanceM, legendKey, type Difficulty, type LatLon, type LegendKey, type PisteData } from './pistes';

export type RunLevel = Exclude<LegendKey, 'lift'> | 'other';

export interface TrailRun {
  /** Name as mapped in OpenStreetMap, usually Japanese. */
  name: string;
  /** The official course this run is, when its name matches one. */
  course?: Course;
  level: RunLevel;
  lengthM: number;
  /** Indexes into PisteData.runs: one run is often several mapped pieces. */
  idx: number[];
}

export interface TrailLift {
  name?: string;
  /** OSM aerialway type: gondola, chair_lift… */
  type: string;
  lengthM: number;
}

export interface TrailStats {
  runs: number;
  lifts: number;
  totalKm: number;
  /** Kilometres of run per level. */
  kmByLevel: Record<RunLevel, number>;
  longest?: TrailRun;
}

export const RUN_LEVELS: RunLevel[] = ['easy', 'intermediate', 'advanced', 'other'];

export const lineLengthM = (line: LatLon[]): number =>
  line.slice(1).reduce((sum, p, i) => sum + distanceM(line[i]!, p), 0);

/** A run's level for the legend; legendKey never gives 'lift' for a run. */
export const runLevel = (d: Difficulty): RunLevel => (legendKey(d) as Exclude<LegendKey, 'lift'> | null) ?? 'other';

const LEVEL_RANK: Record<RunLevel, number> = { other: 0, easy: 1, intermediate: 2, advanced: 3 };

/**
 * Named runs, one entry per name: the pieces' lengths are added up and the
 * hardest piece sets the level. Sorted by level (easy first), then longest first.
 */
export function trailRuns(data: PisteData, courses: Course[] = []): TrailRun[] {
  const byName = new Map<string, TrailRun>();
  data.runs.forEach((r, i) => {
    if (!r.name) return;
    const key = matchKey(r.name) || r.name;
    const level = runLevel(r.difficulty);
    const seen = byName.get(key);
    if (seen) {
      seen.lengthM += lineLengthM(r.line);
      seen.idx.push(i);
      if (LEVEL_RANK[level] > LEVEL_RANK[seen.level]) seen.level = level;
    } else {
      byName.set(key, { name: r.name, level, lengthM: lineLengthM(r.line), idx: [i] });
    }
  });
  const runs = [...byName.values()].map((run) => ({ ...run, lengthM: Math.round(run.lengthM) }));
  for (const course of courses) {
    const idx = new Set(runsForCourse(course, data.runs));
    const run = runs.find((x) => !x.course && x.idx.some((i) => idx.has(i)));
    if (run) run.course = course;
  }
  return runs.sort((a, b) => RUN_LEVELS.indexOf(a.level) - RUN_LEVELS.indexOf(b.level) || b.lengthM - a.lengthM);
}

/** Lifts, named ones first, longest first. */
export function trailLifts(data: PisteData): TrailLift[] {
  return data.lifts
    .map((l) => ({ ...(l.name ? { name: l.name } : {}), type: l.type, lengthM: Math.round(lineLengthM(l.line)) }))
    .sort((a, b) => Number(Boolean(b.name)) - Number(Boolean(a.name)) || b.lengthM - a.lengthM);
}

/** Totals for the page header; unnamed runs count towards the kilometres too. */
export function trailStats(data: PisteData, named: TrailRun[]): TrailStats {
  const kmByLevel: Record<RunLevel, number> = { easy: 0, intermediate: 0, advanced: 0, other: 0 };
  for (const r of data.runs) kmByLevel[runLevel(r.difficulty)] += lineLengthM(r.line) / 1000;
  const round = (n: number) => Math.round(n * 10) / 10;
  for (const k of RUN_LEVELS) kmByLevel[k] = round(kmByLevel[k]);
  const longest = named.reduce<TrailRun | undefined>((best, r) => (!best || r.lengthM > best.lengthM ? r : best), undefined);
  return {
    runs: named.length,
    lifts: data.lifts.length,
    totalKm: round(RUN_LEVELS.reduce((sum, k) => sum + kmByLevel[k], 0)),
    kmByLevel,
    ...(longest ? { longest } : {}),
  };
}

/** Runs whose name (mapped or official, any language) contains the query; all of them for a blank one. */
export function filterRuns(runs: TrailRun[], query: string): TrailRun[] {
  const q = matchKey(query);
  if (!q) return runs;
  return runs.filter((r) =>
    [r.name, r.course?.name, r.course?.nameEn, r.course?.nameZhTW].some((n) => n && matchKey(n).includes(q)),
  );
}
