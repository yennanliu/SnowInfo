/**
 * What a resort offers, for the list filters: how well it suits each skill
 * level and which features it has. Worked out at build time from the official
 * course list (or the OpenStreetMap runs when there is none) and saved in
 * resorts.json, so the list page needs no per-resort files.
 */
import { coursesFromRuns, courseSummary, type Course, type ResortDetails } from './details';
import type { PisteData } from './pistes';
import { skillFit, type Fit, type SkillStage } from './skill';

export const FEATURES = ['night', 'powder', 'moguls', 'forest', 'park', 'longRun', 'family', 'gondola', 'bus'] as const;
export type Feature = (typeof FEATURES)[number];

export interface ResortProfile {
  /** Where the courses came from. */
  source: 'official' | 'osm';
  /** Absent when too few courses have a known level. */
  fit?: Record<SkillStage, Fit>;
  features: Feature[];
}

/** A level counts as suited from "good" (2 of 3) up. */
export const GOOD_FIT = 2;
/** A run at least this long counts as a long run. */
export const LONG_RUN_M = 3000;

const WORDS: Partial<Record<Feature, RegExp>> = {
  night: /night|ナイター/i,
  powder: /ungroomed|powder|off-piste|deep[- ]snow|非圧雪|パウダー|新雪/i,
  moguls: /mogul|bump|コブ|モーグル/i,
  forest: /tree|wood|forest|glade|林間|ツリー/i,
  park: /\bpark\b|jump|kicker|half-?pipe|パーク|キッカー/i,
  family: /\bkids?\b|family|families|child|sled|キッズ|ファミリー|そり|ソリ/i,
  gondola: /gondola|ropeway|ゴンドラ|ロープウェ/i,
};

const courseText = (c: Course) => [c.name, c.nameEn, c.feature?.en].filter(Boolean).join(' ');

export function resortProfile(
  details: ResortDetails | null,
  pistes: PisteData | null,
  longestRunKm: number | undefined,
): ResortProfile | null {
  const official = details?.courses.length ? details.courses : null;
  const courses = official ?? (pistes ? coursesFromRuns(pistes) : []);
  const text = courses.map(courseText).join('\n');
  const has = new Set<Feature>();
  for (const [f, re] of Object.entries(WORDS) as [Feature, RegExp][]) if (re.test(text)) has.add(f);

  if (details?.tickets?.rows.some((r) => r.type === 'night')) has.add('night');
  if (pistes?.runs.some((r) => r.difficulty === 'freeride')) has.add('powder');
  if (pistes?.lifts.some((l) => l.type === 'gondola' || l.type === 'cable_car')) has.add('gondola');
  if ((courseSummary(courses).longestM ?? 0) >= LONG_RUN_M || (longestRunKm ?? 0) * 1000 >= LONG_RUN_M) has.add('longRun');
  if (details?.bus?.routes.length) has.add('bus');

  const fit = skillFit(courses)?.fit;
  if (!fit && !has.size) return null;
  const profile: ResortProfile = { source: official ? 'official' : 'osm', features: FEATURES.filter((f) => has.has(f)) };
  if (fit) profile.fit = fit;
  return profile;
}

/** True when the resort suits every chosen level and has every chosen feature. */
export function matchesProfile(p: ResortProfile | undefined, levels: SkillStage[], features: Feature[]): boolean {
  if (!levels.length && !features.length) return true;
  if (!p) return false;
  if (levels.some((s) => (p.fit?.[s] ?? 0) < GOOD_FIT)) return false;
  return features.every((f) => p.features.includes(f));
}
