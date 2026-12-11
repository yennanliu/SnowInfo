/**
 * Sanity checks for the weather the job is about to save. A change in the
 * Open-Meteo response (units, a missing variable, an outage that returns zeros)
 * would otherwise be committed and served as if it were real. The weather job
 * stops without saving when any of these fire, so the last good snapshot stays.
 */
import type { Conditions, LevelConditions } from '../types';

/** Plausible ranges for Japanese ski areas, wide enough never to fire on real weather. */
const RANGES = {
  snowDepthCm: [0, 1500],
  snowfall7dCm: [0, 1500],
  forecast3dCm: [0, 800],
  tempC: [-45, 45],
  elevationM: [-100, 4000],
  dailyCm: [0, 300],
} as const;
/** Days in `daily`: 7 past days, today and 3 forecast days. */
const DAILY_DAYS = 11;
/** The vanished-snow check needs this many resorts with snow last run. */
const MIN_WITH_SNOW = 20;
/** Share of them that may lose all their snow between two runs. */
const MAX_LOST_SHARE = 0.8;
/** Snow depth (cm) that counts as "had snow" last run. */
const HAD_SNOW_CM = 10;

type Fields = Pick<Conditions, 'snowDepthCm' | 'snowfall7dCm' | 'forecast3dCm' | 'tempC'> & Partial<Pick<LevelConditions, 'elevationM'>>;

function rangeProblems(where: string, c: Fields): string[] {
  const out: string[] = [];
  for (const key of ['snowDepthCm', 'snowfall7dCm', 'forecast3dCm', 'tempC', 'elevationM'] as const) {
    const v = c[key];
    if (v === undefined && key === 'elevationM') continue;
    const [min, max] = RANGES[key];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) out.push(`${where} ${key} ${String(v)}`);
  }
  return out;
}

/** What looks wrong with this run's weather, compared with the last saved run; empty when it looks fine. */
export function weatherProblems(now: Record<string, Conditions>, previous: Record<string, Conditions> | null): string[] {
  const problems: string[] = [];
  for (const [id, c] of Object.entries(now)) {
    problems.push(...rangeProblems(`${id}:`, c));
    if (c.base) problems.push(...rangeProblems(`${id}: base`, c.base));
    if (c.summit) problems.push(...rangeProblems(`${id}: summit`, c.summit));
    if (!Array.isArray(c.daily) || c.daily.length !== DAILY_DAYS) problems.push(`${id}: daily has ${Array.isArray(c.daily) ? c.daily.length : 'no'} days, not ${DAILY_DAYS}`);
    for (const d of Array.isArray(c.daily) ? c.daily : []) {
      const [min, max] = RANGES.dailyCm;
      if (typeof d.cm !== 'number' || !Number.isFinite(d.cm) || d.cm < min || d.cm > max) problems.push(`${id}: daily ${d.date} ${String(d.cm)} cm`);
    }
  }

  if (previous) {
    const hadSnow = Object.keys(now).filter((id) => (previous[id]?.snowDepthCm ?? 0) >= HAD_SNOW_CM);
    const lost = hadSnow.filter((id) => now[id]!.snowDepthCm === 0);
    if (hadSnow.length >= MIN_WITH_SNOW && lost.length / hadSnow.length >= MAX_LOST_SHARE) {
      problems.push(`${lost.length} of ${hadSnow.length} resorts with snow last run now have none`);
    }
  }

  const temps = Object.values(now).map((c) => c.tempC);
  if (temps.length >= MIN_WITH_SNOW && temps.every((t) => t === temps[0])) {
    problems.push(`every resort has the same temperature (${String(temps[0])} °C)`);
  }
  return problems;
}
