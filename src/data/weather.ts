import type { Conditions, DailySnow, Resort } from '../types';
import { SNAPSHOT_PATH, snapshotUsable, type Snapshot } from './snapshot';

export const CHUNK_SIZE = 100;
export const CACHE_TTL_MS = 60 * 60 * 1000;
export const CACHE_KEY = 'snowinfo:conditions:v2';
const ENDPOINT = 'https://api.open-meteo.com/v1/forecast';

/** The slice of an Open-Meteo forecast response this app reads. */
export interface OpenMeteoLocation {
  current: { time: string; temperature_2m: number | null };
  hourly: { time: string[]; snow_depth: (number | null)[] };
  daily: { time: string[]; snowfall_sum: (number | null)[] };
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
export interface WeatherDeps {
  fetchFn: (url: string) => Promise<Response>;
  storage: StorageLike | null;
  now: () => Date;
}

type Located = Pick<Resort, 'id' | 'location'>;
type ConditionsById = Record<string, Conditions>;

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export function buildForecastUrl(points: { lat: number; lon: number }[]): string {
  const params = new URLSearchParams({
    latitude: points.map((p) => p.lat).join(','),
    longitude: points.map((p) => p.lon).join(','),
    hourly: 'snow_depth',
    daily: 'snowfall_sum',
    current: 'temperature_2m',
    past_days: '7',
    forecast_days: '4',
    timezone: 'Asia/Tokyo',
  });
  return `${ENDPOINT}?${params.toString().replace(/%2C/g, ',').replace(/%2F/g, '/')}`;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function parseLocation(data: OpenMeteoLocation, now: Date): Conditions {
  const nowLocal = data.current.time; // "YYYY-MM-DDTHH:MM" in Asia/Tokyo
  const today = nowLocal.slice(0, 10);

  let depthM = 0;
  data.hourly.time.forEach((time, i) => {
    const v = data.hourly.snow_depth[i];
    if (time <= nowLocal && v !== null && v !== undefined) depthM = v;
  });

  const daily: DailySnow[] = data.daily.time.map((date, i) => ({
    date,
    cm: round1(data.daily.snowfall_sum[i] ?? 0),
    kind: date < today ? 'past' : date === today ? 'today' : 'forecast',
  }));
  const sum = (kind: DailySnow['kind']) =>
    daily.reduce((s, d, i) => (d.kind === kind ? s + (data.daily.snowfall_sum[i] ?? 0) : s), 0);

  return {
    snowDepthCm: Math.round(depthM * 100),
    snowfall7dCm: round1(sum('past')),
    forecast3dCm: round1(sum('forecast')),
    daily,
    tempC: data.current.temperature_2m ?? Number.NaN,
    fetchedAt: now.toISOString(),
  };
}

interface CacheEntry {
  savedAt: number;
  ids: string;
  data: ConditionsById;
}

function readCache(storage: StorageLike | null, ids: string, now: number): ConditionsById | null {
  if (!storage) return null;
  try {
    const entry = JSON.parse(storage.getItem(CACHE_KEY) ?? 'null') as CacheEntry | null;
    if (entry && entry.ids === ids && now - entry.savedAt < CACHE_TTL_MS) return entry.data;
  } catch {
    // Corrupt entry: fall through and refetch.
  }
  return null;
}

function writeCache(storage: StorageLike | null, entry: CacheEntry) {
  try {
    storage?.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Storage full or blocked: caching is best effort.
  }
}

/** Fetches conditions for every resort, in chunks, with a 1-hour localStorage cache. */
export async function fetchConditions(resorts: Located[], deps: WeatherDeps): Promise<ConditionsById> {
  const ids = resorts.map((r) => r.id).join(',');
  const now = deps.now();
  const cached = readCache(deps.storage, ids, now.getTime());
  if (cached) return cached;

  const result: ConditionsById = {};
  for (const group of chunk(resorts, CHUNK_SIZE)) {
    const res = await deps.fetchFn(buildForecastUrl(group.map((r) => r.location)));
    if (!res.ok) throw new Error(`Open-Meteo request failed (HTTP ${res.status})`);
    const body = (await res.json()) as OpenMeteoLocation | OpenMeteoLocation[];
    const locations = Array.isArray(body) ? body : [body];
    group.forEach((r, i) => {
      const loc = locations[i];
      if (loc) result[r.id] = parseLocation(loc, now);
    });
  }
  writeCache(deps.storage, { savedAt: now.getTime(), ids, data: result });
  return result;
}

/**
 * The saved snapshot (public/data/conditions.json, refreshed every 3 hours by a
 * scheduled workflow) when it's fresh; otherwise a live Open-Meteo fetch.
 */
export async function loadConditions(resorts: Located[], deps: WeatherDeps): Promise<ConditionsById> {
  try {
    const res = await deps.fetchFn(SNAPSHOT_PATH);
    if (res.ok) {
      const snap = (await res.json()) as Partial<Snapshot>;
      if (
        typeof snap.fetchedAt === 'string' && snap.conditions && typeof snap.conditions === 'object' &&
        snapshotUsable(snap as Snapshot, resorts.map((r) => r.id), deps.now())
      ) {
        return snap.conditions;
      }
    }
  } catch {
    // No usable snapshot: fall through to a live fetch.
  }
  return fetchConditions(resorts, deps);
}
