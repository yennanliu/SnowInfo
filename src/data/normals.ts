/**
 * Weather normals saved in the repo, one file per resort at
 * public/data/normals/<id>.json, so resort pages don't each fetch 10 seasons
 * of history. Written by scripts/update-normals.ts; read by loadOutlook.
 */
import { HISTORY_SEASONS, SEASON_DAYS, type Normals } from './outlook';

export interface NormalsFile {
  id: string;
  /** First year of the season these normals are for: 2026 means the 2016-17 to 2025-26 seasons. */
  season: number;
  seasons: number;
  source: 'open-meteo-era5';
  computedAt: string;
  /** One value per season day from October 1. */
  snow: number[];
  tMax: number[];
  tMin: number[];
  cumMean: number[];
  cumMin: number[];
  cumMax: number[];
}

export function toNormalsFile(id: string, season: number, n: Normals, computedAt: string): NormalsFile {
  return {
    id, season, seasons: n.seasons, source: 'open-meteo-era5', computedAt,
    snow: n.byDay.map((d) => d.snowCm),
    tMax: n.byDay.map((d) => d.tMax),
    tMin: n.byDay.map((d) => d.tMin),
    cumMean: n.cum.map((c) => c.mean),
    cumMin: n.cum.map((c) => c.min),
    cumMax: n.cum.map((c) => c.max),
  };
}

const isNumbers = (x: unknown): x is number[] =>
  Array.isArray(x) && x.length === SEASON_DAYS && x.every((v) => typeof v === 'number' && Number.isFinite(v));

/** The normals in a saved file, if it is for this resort and season and well formed. */
export function fromNormalsFile(raw: unknown, id: string, season: number): Normals | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const f = raw as Partial<NormalsFile>;
  if (f.id !== id || f.season !== season || typeof f.seasons !== 'number' || f.seasons < 1) return null;
  const cols = [f.snow, f.tMax, f.tMin, f.cumMean, f.cumMin, f.cumMax];
  if (!cols.every(isNumbers)) return null;
  const [snow, tMax, tMin, cumMean, cumMin, cumMax] = cols as number[][];
  return {
    seasons: f.seasons,
    byDay: snow!.map((s, d) => ({ snowCm: s, tMax: tMax![d]!, tMin: tMin![d]! })),
    cum: cumMean!.map((m, d) => ({ mean: m, min: cumMin![d]!, max: cumMax![d]! })),
  };
}

/** Seasons to fetch for one resort's normals: [from, to] date pairs, October 1 to May 31. */
export function seasonRanges(season: number): [string, string][] {
  return Array.from({ length: HISTORY_SEASONS }, (_, k) => {
    const y = season - HISTORY_SEASONS + k;
    return [`${y}-10-01`, `${y + 1}-05-31`];
  });
}

/**
 * Which resorts to fill next: those with no file or one for an older season,
 * resorts with detail pages first, then by id; at most `max`.
 */
export function resortsToUpdate(
  ids: string[], existing: Map<string, number>, season: number, preferred: Set<string>, max: number,
): string[] {
  return ids
    .filter((id) => (existing.get(id) ?? -1) < season)
    .sort((a, b) => Number(preferred.has(b)) - Number(preferred.has(a)) || a.localeCompare(b))
    .slice(0, max);
}
