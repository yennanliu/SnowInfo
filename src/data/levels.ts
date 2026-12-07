/**
 * Base and summit points per resort, for weather at both ends of the slopes.
 *
 * The weather model's grid cell is often lower than the slopes, so the
 * scheduled weather job also asks Open-Meteo for the lowest and highest lift
 * stations, with their height (the `elevation` parameter), which changes the
 * temperature and how much precipitation falls as snow.
 *
 * public/data/levels.json is made by `npm run levels` from the lift ends in
 * public/data/pistes/ and the Open-Meteo elevation model (90 m DEM).
 */
import type { LatLon, PisteData } from './pistes';
import type { Resort } from '../types';

export interface LevelPoint {
  lat: number;
  lon: number;
  /** Height above sea level, in metres. */
  m: number;
}
export interface ResortLevels {
  base: LevelPoint;
  summit: LevelPoint;
}
export interface LevelsFile {
  source: 'open-meteo-elevation';
  generatedAt: string;
  resorts: Record<string, ResortLevels & { from: 'lifts' | 'runs' }>;
}

export const LEVELS_PATH = 'public/data/levels.json';
/** Below this much vertical, base and summit weather barely differ: one reading is enough. */
export const MIN_VERTICAL_M = 80;
/** Points per elevation API request. */
export const ELEVATION_BATCH = 100;

const LIFT_TYPES = new Set([
  'cable_car', 'gondola', 'mixed_lift', 'chair_lift', 'drag_lift', 't-bar', 'j-bar', 'platter', 'rope_tow', 'magic_carpet',
]);

/** The two ends of every lift, or of every run when OpenStreetMap has no lifts. */
export function endpoints(p: PisteData): { from: 'lifts' | 'runs'; points: LatLon[] } {
  const lifts = p.lifts.filter((l) => LIFT_TYPES.has(l.type) && l.line.length >= 2);
  const from = lifts.length ? 'lifts' : 'runs';
  const lines = lifts.length ? lifts.map((l) => l.line) : p.runs.filter((r) => r.line.length >= 2).map((r) => r.line);
  const seen = new Set<string>();
  const points: LatLon[] = [];
  for (const line of lines) {
    for (const pt of [line[0]!, line[line.length - 1]!]) {
      const key = pt.join(',');
      if (!seen.has(key)) {
        seen.add(key);
        points.push(pt);
      }
    }
  }
  return { from, points };
}

/** The lowest and highest of the points, or null when they are too close in height. */
export function pickLevels(points: LatLon[], heights: number[]): ResortLevels | null {
  let lo = -1;
  let hi = -1;
  heights.forEach((h, i) => {
    if (!Number.isFinite(h) || !points[i]) return;
    if (lo < 0 || h < heights[lo]!) lo = i;
    if (hi < 0 || h > heights[hi]!) hi = i;
  });
  if (lo < 0 || heights[hi]! - heights[lo]! < MIN_VERTICAL_M) return null;
  const at = (i: number): LevelPoint => ({ lat: points[i]![0], lon: points[i]![1], m: Math.round(heights[i]!) });
  return { base: at(lo), summit: at(hi) };
}

export function elevationUrl(points: LatLon[]): string {
  return `https://api.open-meteo.com/v1/elevation?latitude=${points.map((p) => p[0]).join(',')}&longitude=${points.map((p) => p[1]).join(',')}`;
}

const isPoint = (v: unknown): v is LevelPoint =>
  !!v && typeof v === 'object' && ['lat', 'lon', 'm'].every((k) => typeof (v as Record<string, unknown>)[k] === 'number');

/** Reads levels.json, keeping only well-formed entries. */
export function parseLevelsFile(raw: unknown): LevelsFile {
  const out: LevelsFile = { source: 'open-meteo-elevation', generatedAt: '', resorts: {} };
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<LevelsFile>;
  if (typeof r.generatedAt === 'string') out.generatedAt = r.generatedAt;
  for (const [id, v] of Object.entries(r.resorts ?? {})) {
    if (v && isPoint(v.base) && isPoint(v.summit)) out.resorts[id] = { from: v.from === 'runs' ? 'runs' : 'lifts', base: v.base, summit: v.summit };
  }
  return out;
}

/** The points to fetch weather for: the lift positions, with the official heights when the resort publishes them. */
export function levelPoints(resort: Pick<Resort, 'id' | 'elevation'>, file: LevelsFile): ResortLevels | null {
  const l = file.resorts[resort.id];
  if (!l) return null;
  return {
    base: { lat: l.base.lat, lon: l.base.lon, m: resort.elevation?.base ?? l.base.m },
    summit: { lat: l.summit.lat, lon: l.summit.lon, m: resort.elevation?.top ?? l.summit.m },
  };
}
