/**
 * Ski runs, connections and lifts from OpenStreetMap with what a route planner needs:
 * OSM node ids (two ways that share a node are joined), one-way and time tags, and a
 * mark on runs drawn as areas. Build-only: saved in data/ski-ways/<id>.json by
 * `npm run ski-ways`, never loaded by the site. The map still draws public/data/pistes.
 */
import { DIFFICULTIES, distanceM, type Difficulty, type LatLon } from './pistes';

export type WayKind = 'run' | 'connection' | 'lift';

export interface SkiWay {
  /** OSM way id. */
  id: number;
  kind: WayKind;
  name?: string;
  /** Runs and connections. */
  difficulty?: Difficulty;
  /** Lifts: the OSM aerialway value. */
  liftType?: string;
  /** OSM node id of each point of `line`. */
  nodes: number[];
  line: LatLon[];
  /** Tagged as usable both ways (`piste:oneway=no`, `oneway=no`, `aerialway:access=both`). */
  twoWay?: true;
  /** Lifts: the ride time from `aerialway:duration`, in minutes. */
  durationMin?: number;
  /** A run drawn as a closed outline rather than a line. */
  area?: true;
}

/** Lift types a skier rides on snow. No zip lines, stations, pylons or goods lifts. */
const LIFT_TYPES = new Set([
  'cable_car', 'gondola', 'mixed_lift', 'chair_lift', 'drag_lift', 't-bar', 'j-bar', 'platter', 'rope_tow', 'magic_carpet',
]);

/**
 * One query for a box around all the resorts, `margin` degrees wider. `out geom`
 * (not `out geom tags`) so each way comes with its node ids as well as its line.
 */
export function waysQuery(points: { lat: number; lon: number }[], margin: number): string {
  const r = (n: number) => Math.round(n * 100) / 100;
  const s = r(Math.min(...points.map((p) => p.lat)) - margin);
  const w = r(Math.min(...points.map((p) => p.lon)) - margin);
  const n = r(Math.max(...points.map((p) => p.lat)) + margin);
  const e = r(Math.max(...points.map((p) => p.lon)) + margin);
  const box = `(${s},${w},${n},${e})`;
  return `[out:json][timeout:180];(way["piste:type"~"downhill|connection"]${box};way["aerialway"]${box};);out geom;`;
}

/** Minutes from an OSM duration: "8", "8.5", "7:30" (mm:ss) or "0:07:30" (hh:mm:ss). */
export function durationMinutes(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const parts = v.trim().split(':').map(Number);
  if (!parts.length || parts.length > 3 || parts.some((n) => !Number.isFinite(n) || n < 0)) return undefined;
  const [a = 0, b = 0, c = 0] = parts;
  const min = parts.length === 1 ? a : parts.length === 2 ? a + b / 60 : a * 60 + b + c / 60;
  return min > 0 ? Math.round(min * 10) / 10 : undefined;
}

interface OverpassWay {
  type: string;
  id?: number;
  tags?: Record<string, string>;
  nodes?: number[];
  geometry?: { lat: number; lon: number }[];
}

const round5 = (n: number) => Math.round(n * 1e5) / 1e5;

export function parseWays(data: { elements?: OverpassWay[] }): SkiWay[] {
  const ways: SkiWay[] = [];
  for (const e of data.elements ?? []) {
    const tags = e.tags ?? {};
    const line: LatLon[] = (e.geometry ?? []).map((p) => [round5(p.lat), round5(p.lon)]);
    const nodes = e.nodes ?? [];
    if (e.type !== 'way' || typeof e.id !== 'number' || line.length < 2 || nodes.length !== line.length) continue;
    const name = tags.name ?? tags['piste:name'];
    const base = { id: e.id, ...(name ? { name } : {}) };
    const types = (tags['piste:type'] ?? '').split(';').map((t) => t.trim());
    if (types.includes('downhill') || types.includes('connection')) {
      const d = tags['piste:difficulty'] as Difficulty | undefined;
      const closed = nodes[0] === nodes[nodes.length - 1];
      ways.push({
        ...base,
        kind: types.includes('downhill') ? 'run' : 'connection',
        difficulty: d && (DIFFICULTIES as readonly string[]).includes(d) ? d : 'unknown',
        nodes,
        line,
        ...(tags['piste:oneway'] === 'no' || tags.oneway === 'no' ? { twoWay: true as const } : {}),
        ...(closed || tags.area === 'yes' ? { area: true as const } : {}),
      });
    } else if (tags.aerialway && LIFT_TYPES.has(tags.aerialway)) {
      const durationMin = durationMinutes(tags['aerialway:duration'] ?? tags.duration);
      ways.push({
        ...base,
        kind: 'lift',
        liftType: tags.aerialway,
        nodes,
        line,
        ...(tags['aerialway:access'] === 'both' || tags.oneway === 'no' ? { twoWay: true as const } : {}),
        ...(durationMin ? { durationMin } : {}),
      });
    }
  }
  return ways;
}

/** The ways with any point within `radiusM` of a resort. */
export function waysNear(all: SkiWay[], at: { lat: number; lon: number }, radiusM: number): SkiWay[] {
  const c: LatLon = [at.lat, at.lon];
  return all.filter((w) => w.line.some((p) => distanceM(c, p) <= radiusM));
}

const KINDS: readonly unknown[] = ['run', 'connection', 'lift'];
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isPoint = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && Number.isFinite(n));
const optional = (v: unknown, ok: (x: unknown) => boolean) => v === undefined || ok(v);

/** Whether a value read from data/ski-ways is a well-formed way. */
export function isSkiWay(v: unknown): v is SkiWay {
  if (!isObj(v) || !Number.isInteger(v.id) || !KINDS.includes(v.kind)) return false;
  if (!Array.isArray(v.line) || v.line.length < 2 || !v.line.every(isPoint)) return false;
  if (!Array.isArray(v.nodes) || v.nodes.length !== v.line.length || !v.nodes.every((n) => Number.isInteger(n))) return false;
  const lift = v.kind === 'lift';
  return (
    optional(v.name, (x) => typeof x === 'string') &&
    (lift ? typeof v.liftType === 'string' && v.difficulty === undefined : (DIFFICULTIES as readonly unknown[]).includes(v.difficulty)) &&
    optional(v.twoWay, (x) => x === true) &&
    optional(v.area, (x) => x === true && !lift) &&
    optional(v.durationMin, (x) => lift && typeof x === 'number' && x > 0)
  );
}
