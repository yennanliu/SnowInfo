/**
 * Which skiers and snowboarders a resort suits, from its course list: how many
 * courses there are of each level, how steep the steepest is and how long the
 * longest is. A rule of thumb, explained on the page, not a resort rating.
 */
import { courseSummary, type Course } from './details';

export const SKILL_STAGES = ['firstTimer', 'snowplough', 'sTurns', 'carving', 'steeps', 'expert'] as const;
export type SkillStage = (typeof SKILL_STAGES)[number];

/** 0 = not really, 1 = a little, 2 = good, 3 = great. */
export type Fit = 0 | 1 | 2 | 3;

export interface SkillFit {
  fit: Record<SkillStage, Fit>;
  /** The run of stages that fit best (all at the top score), lowest first. */
  best: SkillStage[];
  /** Course counts the fit was worked out from. */
  counts: { beginner: number; intermediate: number; advanced: number; expert: number };
}

const clamp = (n: number): Fit => Math.max(0, Math.min(3, n)) as Fit;
const share = (n: number, total: number) => (total ? n / total : 0);

/** Needs at least two courses with a known level; otherwise null. */
export function skillFit(courses: Course[]): SkillFit | null {
  const sum = courseSummary(courses);
  const { beginner: b, intermediate: i, advanced: a, expert: e } = sum.byLevel;
  const known = b + i + a + e;
  if (known < 2) return null;
  const steepest = sum.steepestDeg ?? 0;
  const longest = sum.longestM ?? 0;
  const hard = a + e;

  const fit: Record<SkillStage, Fit> = {
    // Gentle, mostly beginner terrain helps on the first day.
    firstTimer: clamp(b === 0 ? 0 : share(b, known) >= 0.4 ? 3 : share(b, known) >= 0.2 ? 2 : 1),
    // Snowplough turns need a few beginner runs to link up.
    snowplough: clamp(b === 0 ? 0 : b >= 3 || share(b, known) >= 0.3 ? 3 : 2),
    // Linked S-turns: intermediate runs, or at least wide beginner ones.
    sTurns: clamp(i >= 3 || share(i, known) >= 0.3 ? 3 : i >= 1 ? 2 : b >= 1 ? 1 : 0),
    // Carving wants several groomed intermediate or advanced runs, ideally long ones.
    carving: clamp(i + a === 0 ? 0 : (i + a >= 4 ? 2 : 1) + (longest >= 1000 && i + a >= 2 ? 1 : 0)),
    // Steeps and moguls: advanced runs, more so with a steep pitch.
    steeps: clamp(hard === 0 ? 0 : (hard >= 4 || share(hard, known) >= 0.3 ? 2 : 1) + (steepest >= 30 ? 1 : 0)),
    // Experts want expert runs or very steep ones.
    expert: clamp(e >= 2 || (e >= 1 && steepest >= 35) ? 3 : e >= 1 ? 2 : a >= 3 || steepest >= 32 ? 1 : 0),
  };

  const top = Math.max(...SKILL_STAGES.map((s) => fit[s]));
  const best = SKILL_STAGES.filter((s) => fit[s] === top);
  return { fit, best, counts: { beginner: b, intermediate: i, advanced: a, expert: e } };
}
