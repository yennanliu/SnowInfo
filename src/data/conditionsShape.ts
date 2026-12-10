/**
 * Runtime checks for weather data that comes from outside the bundle: Open-Meteo
 * responses, the saved snapshot (public/data/conditions.json) and the browser cache.
 * TypeScript casts trust the data; these check it, so a changed API or a broken
 * file falls back cleanly instead of showing NaN or crashing a page.
 */
import type { Conditions, DailySnow, LevelConditions } from '../types';
import type { OpenMeteoLocation } from './weather';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isNumOrNull = (v: unknown) => v === null || isNum(v);
const isStrList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isSeries = (time: unknown, values: unknown) =>
  isStrList(time) && Array.isArray(values) && values.length === time.length && values.every(isNumOrNull);

/** True when `v` has every field of an Open-Meteo forecast location this app reads. */
export function isOpenMeteoLocation(v: unknown): v is OpenMeteoLocation {
  if (!isObj(v) || !isObj(v.current) || !isObj(v.hourly) || !isObj(v.daily)) return false;
  return (
    typeof v.current.time === 'string' &&
    isNumOrNull(v.current.temperature_2m) &&
    isSeries(v.hourly.time, v.hourly.snow_depth) &&
    isSeries(v.daily.time, v.daily.snowfall_sum)
  );
}

const DAILY_KINDS: readonly unknown[] = ['past', 'today', 'forecast'] satisfies DailySnow['kind'][];

/** JSON has no NaN: a missing temperature is saved as null. Reads it back as NaN. */
const readTemp = (v: unknown): number | undefined => (v === null ? Number.NaN : isNum(v) ? v : undefined);

function readLevel(v: unknown): LevelConditions | null {
  if (!isObj(v)) return null;
  const tempC = readTemp(v.tempC);
  if (
    tempC === undefined ||
    !isNum(v.elevationM) || !isNum(v.snowDepthCm) || !isNum(v.snowfall7dCm) || !isNum(v.forecast3dCm)
  ) {
    return null;
  }
  return { elevationM: v.elevationM, snowDepthCm: v.snowDepthCm, snowfall7dCm: v.snowfall7dCm, forecast3dCm: v.forecast3dCm, tempC };
}

/** Saved or cached conditions for one resort, checked; null when malformed. */
export function readConditions(v: unknown): Conditions | null {
  if (!isObj(v)) return null;
  const tempC = readTemp(v.tempC);
  if (
    tempC === undefined ||
    !isNum(v.snowDepthCm) || !isNum(v.snowfall7dCm) || !isNum(v.forecast3dCm) ||
    typeof v.fetchedAt !== 'string' || !Array.isArray(v.daily)
  ) {
    return null;
  }
  const daily = v.daily;
  if (!daily.every((d) => isObj(d) && typeof d.date === 'string' && isNum(d.cm) && DAILY_KINDS.includes(d.kind))) return null;
  const out: Conditions = {
    snowDepthCm: v.snowDepthCm,
    snowfall7dCm: v.snowfall7dCm,
    forecast3dCm: v.forecast3dCm,
    daily: daily as DailySnow[],
    tempC,
    fetchedAt: v.fetchedAt,
  };
  for (const key of ['base', 'summit'] as const) {
    if (v[key] === undefined) continue;
    const level = readLevel(v[key]);
    if (!level) return null;
    out[key] = level;
  }
  return out;
}

/**
 * Conditions by resort id, checked. Malformed entries are left out, so a reader
 * that needs every resort sees them as missing and fetches live instead.
 */
export function readConditionsById(v: unknown): Record<string, Conditions> | null {
  if (!isObj(v)) return null;
  const out: Record<string, Conditions> = {};
  for (const [id, raw] of Object.entries(v)) {
    const c = readConditions(raw);
    if (c) out[id] = c;
  }
  return out;
}
