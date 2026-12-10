/** Ski runs and lifts from OpenStreetMap, saved per resort in public/data/pistes/<id>.json. */

export const DIFFICULTIES = ['novice', 'easy', 'intermediate', 'advanced', 'expert', 'freeride', 'unknown'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export type LatLon = [number, number];

export interface Run {
  name?: string;
  difficulty: Difficulty;
  line: LatLon[];
}

export interface Lift {
  name?: string;
  /** OSM aerialway value: gondola, chair_lift, drag_lift, t-bar, magic_carpet… */
  type: string;
  line: LatLon[];
}

export interface PisteData {
  runs: Run[];
  lifts: Lift[];
}

/** Lift types that are lines a skier rides, not stations, pylons or goods lifts. */
const LIFT_TYPES = new Set([
  'cable_car', 'gondola', 'mixed_lift', 'chair_lift', 'drag_lift', 't-bar', 'j-bar', 'platter', 'rope_tow', 'magic_carpet', 'zip_line',
]);

export function overpassQuery(at: { lat: number; lon: number }, radiusM: number): string {
  const around = `(around:${radiusM},${at.lat},${at.lon})`;
  return `[out:json][timeout:60];(way["piste:type"="downhill"]${around};way["aerialway"]${around};);out geom tags;`;
}

/** One query for every resort: a box around them all, `margin` degrees wider. */
export function areaQuery(points: { lat: number; lon: number }[], margin: number): string {
  const r = (n: number) => Math.round(n * 100) / 100;
  const s = r(Math.min(...points.map((p) => p.lat)) - margin);
  const w = r(Math.min(...points.map((p) => p.lon)) - margin);
  const n = r(Math.max(...points.map((p) => p.lat)) + margin);
  const e = r(Math.max(...points.map((p) => p.lon)) + margin);
  const box = `(${s},${w},${n},${e})`;
  return `[out:json][timeout:180];(way["piste:type"="downhill"]${box};way["aerialway"]${box};);out geom tags;`;
}

/** Metres between two points (haversine). */
export function distanceM(a: LatLon, b: LatLon): number {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLon = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

/** The runs and lifts with any point within `radiusM` of a resort. */
export function near(all: PisteData, at: { lat: number; lon: number }, radiusM: number): PisteData {
  const c: LatLon = [at.lat, at.lon];
  const close = (x: { line: LatLon[] }) => x.line.some((p) => distanceM(c, p) <= radiusM);
  return { runs: all.runs.filter(close), lifts: all.lifts.filter(close) };
}

interface OverpassElement {
  type: string;
  tags?: Record<string, string>;
  geometry?: { lat: number; lon: number }[];
}

const round5 = (n: number) => Math.round(n * 1e5) / 1e5;
const lineOf = (e: OverpassElement): LatLon[] => (e.geometry ?? []).map((p) => [round5(p.lat), round5(p.lon)]);

export function parseOverpass(data: { elements?: OverpassElement[] }): PisteData {
  const runs: Run[] = [];
  const lifts: Lift[] = [];
  for (const e of data.elements ?? []) {
    const tags = e.tags ?? {};
    const line = lineOf(e);
    if (e.type !== 'way' || line.length < 2) continue;
    const name = tags.name ?? tags['piste:name'];
    if (tags['piste:type'] === 'downhill') {
      const d = tags['piste:difficulty'] as Difficulty | undefined;
      const run: Run = { difficulty: d && (DIFFICULTIES as readonly string[]).includes(d) ? d : 'unknown', line };
      runs.push(name ? { name, ...run } : run);
    } else if (tags.aerialway && LIFT_TYPES.has(tags.aerialway)) {
      lifts.push(name ? { name, type: tags.aerialway, line } : { type: tags.aerialway, line });
    }
  }
  return { runs, lifts };
}

export function pisteBounds(d: PisteData): [LatLon, LatLon] | null {
  const points = [...d.runs, ...d.lifts].flatMap((x) => x.line);
  if (!points.length) return null;
  const lats = points.map((p) => p[0]);
  const lons = points.map((p) => p[1]);
  return [[Math.min(...lats), Math.min(...lons)], [Math.max(...lats), Math.max(...lons)]];
}

const isLine = (v: unknown): v is LatLon[] =>
  Array.isArray(v) &&
  v.every((p) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && Number.isFinite(n)));
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isName = (v: unknown) => v === undefined || typeof v === 'string';
const isRun = (v: unknown): v is Run =>
  isObj(v) && isLine(v.line) && isName(v.name) && (DIFFICULTIES as readonly unknown[]).includes(v.difficulty);
const isLift = (v: unknown): v is Lift => isObj(v) && isLine(v.line) && isName(v.name) && typeof v.type === 'string';

/** The saved runs and lifts for a resort, or null when there are none. Malformed runs and lifts are left out. */
export async function loadPistes(
  id: string,
  fetchFn: (url: string) => Promise<Response> = (u) => fetch(u),
): Promise<PisteData | null> {
  try {
    const res = await fetchFn(`./data/pistes/${id}.json`);
    if (!res.ok) return null;
    const d = (await res.json()) as { runs?: unknown; lifts?: unknown } | null;
    if (!Array.isArray(d?.runs) || !Array.isArray(d.lifts)) return null;
    return { runs: d.runs.filter(isRun), lifts: d.lifts.filter(isLift) };
  } catch {
    return null;
  }
}

/**
 * Why an Overpass answer cannot be trusted, or null when it is complete. A query
 * that times out or runs out of memory still answers HTTP 200, with a remark and
 * partial (often no) elements: saving that would delete every resort's runs.
 */
export function overpassError(data: unknown): string | null {
  if (typeof data !== 'object' || data === null || !Array.isArray((data as { elements?: unknown }).elements)) {
    return 'Overpass sent no elements';
  }
  const remark = (data as { remark?: unknown }).remark;
  return typeof remark === 'string' && /error/i.test(remark) ? `Overpass: ${remark}` : null;
}

/** Japanese trail-map colours: green beginner, red intermediate, black advanced. */
export const RUN_STYLE: Record<Difficulty, { color: string; weight: number; dashArray?: string }> = {
  novice: { color: '#16a34a', weight: 3 },
  easy: { color: '#16a34a', weight: 3 },
  intermediate: { color: '#dc2626', weight: 3 },
  advanced: { color: '#111827', weight: 3 },
  expert: { color: '#111827', weight: 4.5 },
  freeride: { color: '#ea580c', weight: 3, dashArray: '6 5' },
  unknown: { color: '#6b7280', weight: 2.5 },
};
export const LIFT_STYLE = { color: '#2563eb', weight: 2.5, dashArray: '8 5' } as const;

/** Legend groups, in order. */
export const LEGEND = ['easy', 'intermediate', 'advanced', 'lift'] as const;
export type LegendKey = (typeof LEGEND)[number];
export const legendKey = (d: Difficulty): LegendKey | null =>
  d === 'novice' || d === 'easy' ? 'easy' : d === 'intermediate' ? 'intermediate' : d === 'advanced' || d === 'expert' ? 'advanced' : null;
