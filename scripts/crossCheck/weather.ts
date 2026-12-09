/**
 * Weather, model vs measurement: our Open-Meteo snow depth and temperature
 * (source A, public/data/conditions.json) against the Japan Meteorological
 * Agency's AMeDAS stations (source B), read at the same hour. A station
 * is used only when it is close and at a similar height, and temperatures are
 * moved to the resort's height with the standard lapse rate. Snow depth at
 * one point and a 9 km model cell differ by nature, so only large gaps count.
 */
import { distanceM } from '../../src/data/pistes';
import type { Conditions } from '../../src/types';
import type { CheckResult, Finding } from './findings';

export const AMEDAS_TABLE = 'https://www.jma.go.jp/bosai/amedas/const/amedastable.json';
export const amedasMapUrl = (key: string) => `https://www.jma.go.jp/bosai/amedas/data/map/${key}.json`;

export interface Station {
  id: string;
  name: string;
  lat: number;
  lon: number;
  altM: number;
  /** Measures snow depth. */
  snow: boolean;
}

export interface Observation {
  snowCm?: number;
  tempC?: number;
}

const MAX_KM = 20;
const MAX_ALT_DIFF_M = 300;
const LAPSE_C_PER_M = 0.0065;

type RawStation = { lat: [number, number]; lon: [number, number]; alt: number; kjName: string; enName?: string; elems: string };

/** amedastable.json: degrees and minutes; the 6th flag of "elems" is snow depth. */
export function parseStations(raw: Record<string, RawStation>): Station[] {
  return Object.entries(raw).map(([id, s]) => ({
    id,
    name: s.enName ? `${s.kjName} (${s.enName})` : s.kjName,
    lat: s.lat[0] + s.lat[1] / 60,
    lon: s.lon[0] + s.lon[1] / 60,
    altM: s.alt,
    snow: s.elems[5] === '1',
  }));
}

/** A map snapshot: each value is [reading, quality flag]; only flag 0 (normal) readings are kept. */
export function parseObservations(raw: Record<string, Record<string, [number | null, number]>>): Map<string, Observation> {
  const out = new Map<string, Observation>();
  for (const [id, v] of Object.entries(raw)) {
    const ok = (k: string) => (v[k] && v[k][1] === 0 && typeof v[k][0] === 'number' ? v[k][0] : undefined);
    const o: Observation = {};
    const snow = ok('snow');
    const temp = ok('temp');
    if (snow !== undefined) o.snowCm = snow;
    if (temp !== undefined) o.tempC = temp;
    out.set(id, o);
  }
  return out;
}

/** The AMeDAS snapshot key for a time: Japan time, rounded down to the hour, "YYYYMMDDHH0000"; snow depth is only reported on the hour. */
export function snapshotKey(iso: string): string {
  const jst = new Date(new Date(iso).getTime() + 9 * 3600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${jst.getUTCFullYear()}${p(jst.getUTCMonth() + 1)}${p(jst.getUTCDate())}${p(jst.getUTCHours())}0000`;
}

/** The nearest station that can stand in for the resort: close, at a similar height, and reporting. */
export function pickStation(
  at: { lat: number; lon: number; altM: number },
  stations: Station[],
  obs: Map<string, Observation>,
  need: keyof Observation,
): { station: Station; km: number } | null {
  let best: { station: Station; km: number } | null = null;
  for (const s of stations) {
    if (obs.get(s.id)?.[need] === undefined) continue;
    if (Math.abs(s.altM - at.altM) > MAX_ALT_DIFF_M) continue;
    const km = distanceM([at.lat, at.lon], [s.lat, s.lon]) / 1000;
    if (km <= MAX_KM && (!best || km < best.km)) best = { station: s, km };
  }
  return best;
}

export interface WeatherInput {
  id: string;
  lat: number;
  lon: number;
  /** Height the model value stands for. */
  altM: number;
  conditions: Conditions;
}

const where = (s: Station, km: number, altM: number) => `${s.name}, ${km.toFixed(1)} km away, ${s.altM} m (resort ${Math.round(altM)} m)`;

/** Snow depth: agreed within 15 cm or half the larger value; an error only when one side is deep and the other near bare at a similar height. */
export function judgeSnow(model: number, measured: number, altDiffM: number): 'agree' | 'warn' | 'error' {
  const hi = Math.max(model, measured);
  const lo = Math.min(model, measured);
  if (hi - lo <= Math.max(15, hi / 2)) return 'agree';
  if (hi >= 50 && lo <= hi / 4 && Math.abs(altDiffM) <= 150) return 'error';
  return 'warn';
}

/** Temperature after moving the station's reading to the resort's height. */
export function judgeTemp(model: number, stationAtResort: number): 'agree' | 'warn' | 'error' {
  const d = Math.abs(model - stationAtResort);
  return d <= 5 ? 'agree' : d <= 8 ? 'warn' : 'error';
}

export function compareWeather(inputs: WeatherInput[], stations: Station[], obs: Map<string, Observation>): CheckResult {
  const findings: Finding[] = [];
  const snow = { compared: 0, agreed: 0, skipped: 0 };
  const temp = { compared: 0, agreed: 0, skipped: 0 };
  for (const r of inputs) {
    const at = { lat: r.lat, lon: r.lon, altM: r.altM };
    const s = pickStation(at, stations.filter((x) => x.snow), obs, 'snowCm');
    if (!s) snow.skipped++;
    else {
      const measured = obs.get(s.station.id)!.snowCm!;
      const model = r.conditions.snowDepthCm;
      const verdict = judgeSnow(model, measured, s.station.altM - r.altM);
      snow.compared++;
      if (verdict === 'agree') snow.agreed++;
      else {
        findings.push({
          area: 'weather', id: r.id, level: verdict, check: 'snow depth vs AMeDAS',
          a: `${model} cm (Open-Meteo)`, b: `${measured} cm at ${where(s.station, s.km, r.altM)}`,
        });
      }
    }
    const t = pickStation(at, stations, obs, 'tempC');
    if (!t) temp.skipped++;
    else {
      const raw = obs.get(t.station.id)!.tempC!;
      const moved = raw - LAPSE_C_PER_M * (r.altM - t.station.altM);
      const verdict = judgeTemp(r.conditions.tempC, moved);
      temp.compared++;
      if (verdict === 'agree') temp.agreed++;
      else {
        findings.push({
          area: 'weather', id: r.id, level: verdict, check: 'temperature vs AMeDAS',
          a: `${r.conditions.tempC} °C (Open-Meteo)`,
          b: `${moved.toFixed(1)} °C at the resort's height (${raw} °C measured at ${where(t.station, t.km, r.altM)})`,
        });
      }
    }
  }
  return { findings, coverage: { 'Weather: snow depth vs AMeDAS': snow, 'Weather: temperature vs AMeDAS': temp } };
}
