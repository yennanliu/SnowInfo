/**
 * The resort page's weather outlook, fetched live for one resort:
 * - Open-Meteo forecast: current weather and 14 past + 14 forecast days.
 * - Open-Meteo historical weather (ERA5 reanalysis): the last 10 seasons,
 *   to compare this season and the forecast with what is normal here,
 *   and this season so far.
 */
import { daysBetween } from '../date';
import { fromNormalsFile } from './normals';
import {
  buildSeasonHistory, PAST_SEASONS, parseSeason, seasonHistoryUrl, windowRange, type SeasonHistory, type SeasonSeries,
} from './seasonHistory';

const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive';

/** Past seasons the normals are averaged over. */
export const HISTORY_SEASONS = 10;
/** Days shown either side of today. */
export const WINDOW_DAYS = 14;
/** The season runs October 1 to May 31: 243 days (244 in a leap year; the last is dropped). */
export const SEASON_DAYS = 243;
/** Days either side averaged into a day's normal snowfall, so one storm doesn't make a spike. */
const SMOOTH = 3;

export const NORMALS_TTL_MS = 30 * 864e5;
export const FORECAST_TTL_MS = 60 * 60 * 1000;

type Point = { lat: number; lon: number };

/** 2026 for any day from July 2026 to June 2027. */
export function seasonStartYear(today: string): number {
  const y = Number(today.slice(0, 4));
  return Number(today.slice(5, 7)) >= 7 ? y : y - 1;
}

/** Days since October 1 of the season's first year; outside 0..SEASON_DAYS-1 is off-season. */
export const seasonDay = (date: string, startYear: number): number => daysBetween(`${startYear}-10-01`, date);

const fixed = (n: number) => n.toFixed(4);

export function forecastUrl(p: Point): string {
  const q = new URLSearchParams({
    latitude: fixed(p.lat),
    longitude: fixed(p.lon),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,snowfall_sum,precipitation_sum,wind_gusts_10m_max',
    current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,relative_humidity_2m',
    past_days: String(WINDOW_DAYS),
    // Today counts as a forecast day, so one more gives 14 days after today.
    forecast_days: String(WINDOW_DAYS + 1),
    timezone: 'Asia/Tokyo',
  });
  return `${FORECAST}?${q.toString().replace(/%2C/g, ',').replace(/%2F/g, '/')}`;
}

/** Daily history between two dates (inclusive). */
export function historyUrl(p: Point, from: string, to: string): string {
  const q = new URLSearchParams({
    latitude: fixed(p.lat),
    longitude: fixed(p.lon),
    start_date: from,
    end_date: to,
    daily: 'snowfall_sum,temperature_2m_max,temperature_2m_min',
    timezone: 'Asia/Tokyo',
  });
  return `${ARCHIVE}?${q.toString().replace(/%2C/g, ',').replace(/%2F/g, '/')}`;
}

type Num = number | null;

export interface ForecastResponse {
  current: {
    time: string;
    temperature_2m: Num;
    apparent_temperature: Num;
    weather_code: Num;
    wind_speed_10m: Num;
    wind_direction_10m: Num;
    relative_humidity_2m: Num;
  };
  daily: {
    time: string[];
    weather_code: Num[];
    temperature_2m_max: Num[];
    temperature_2m_min: Num[];
    snowfall_sum: Num[];
    precipitation_sum: Num[];
    wind_gusts_10m_max: Num[];
  };
}

export interface HistoryResponse {
  daily: { time: string[]; snowfall_sum: Num[]; temperature_2m_max: Num[]; temperature_2m_min: Num[] };
  /** Snow depth in metres, when asked for (seasonHistoryUrl). */
  hourly?: { time: string[]; snow_depth: Num[] };
}

export interface CurrentWeather {
  tempC: number | null;
  feelsC: number | null;
  code: number | null;
  windKmh: number | null;
  /** Degrees the wind blows from. */
  windFrom: number | null;
  humidity: number | null;
}

export interface OutlookDay {
  date: string;
  kind: 'past' | 'today' | 'forecast';
  code: number | null;
  tMax: number | null;
  tMin: number | null;
  snowCm: number | null;
  precipMm: number | null;
  gustKmh: number | null;
  /** Normal for this date over past seasons; absent outside the season. */
  normal?: DayNormal;
}

export interface DayNormal {
  snowCm: number;
  tMax: number;
  tMin: number;
}

export interface Normals {
  /** Seasons with complete data that went into the averages. */
  seasons: number;
  /** One per season day (index 0 = October 1). */
  byDay: DayNormal[];
  /** Snowfall since October 1, by season day: average and the least and most of any season. */
  cum: { mean: number; min: number; max: number }[];
}

export interface CumPoint {
  day: number;
  date: string;
  /** This season's snowfall since October 1, up to today. */
  actual?: number;
  /** Continued with the forecast, after today. */
  projected?: number;
  normal: number;
  min: number;
  max: number;
}

export interface Outlook {
  current: CurrentWeather;
  days: OutlookDay[];
  normals: Normals | null;
  /** Snowfall this season so far against normal; null off-season or without history. */
  season: { soFarCm: number; normalCm: number; minCm: number; maxCm: number; cum: CumPoint[] } | null;
  /** Totals over the window: last 14 days and next 14 days, each with their normal. */
  past: { snowCm: number; normalCm: number | null };
  next: { snowCm: number; normalCm: number | null };
  /** November to March, this season and the last three; null without any history. */
  history: SeasonHistory | null;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const val = (xs: Num[] | undefined, i: number): number | null => {
  const v = xs?.[i];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
};

export function parseForecast(data: ForecastResponse): { current: CurrentWeather; days: OutlookDay[] } {
  const c = data.current;
  const num = (v: Num) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const today = c.time.slice(0, 10);
  const d = data.daily;
  return {
    current: {
      tempC: num(c.temperature_2m),
      feelsC: num(c.apparent_temperature),
      code: num(c.weather_code),
      windKmh: num(c.wind_speed_10m),
      windFrom: num(c.wind_direction_10m),
      humidity: num(c.relative_humidity_2m),
    },
    days: d.time.map((date, i) => ({
      date,
      kind: date < today ? 'past' : date === today ? 'today' : 'forecast',
      code: val(d.weather_code, i),
      tMax: val(d.temperature_2m_max, i),
      tMin: val(d.temperature_2m_min, i),
      snowCm: val(d.snowfall_sum, i),
      precipMm: val(d.precipitation_sum, i),
      gustKmh: val(d.wind_gusts_10m_max, i),
    })),
  };
}

/**
 * Normals from the past seasons in the history: per-day averages of snowfall
 * (smoothed over a week) and temperatures, and the spread of season-to-date
 * snowfall. A season with any day missing is left out.
 */
export function computeNormals(history: HistoryResponse, startYear: number): Normals | null {
  const h = history.daily;
  const bySeason = new Map<number, { snow: (number | null)[]; tMax: (number | null)[]; tMin: (number | null)[] }>();
  h.time.forEach((date, i) => {
    const y = seasonStartYear(date);
    if (y >= startYear || y < startYear - HISTORY_SEASONS) return;
    const day = seasonDay(date, y);
    if (day < 0 || day >= SEASON_DAYS) return;
    const s = bySeason.get(y) ?? { snow: Array(SEASON_DAYS).fill(null), tMax: Array(SEASON_DAYS).fill(null), tMin: Array(SEASON_DAYS).fill(null) };
    s.snow[day] = val(h.snowfall_sum, i);
    s.tMax[day] = val(h.temperature_2m_max, i);
    s.tMin[day] = val(h.temperature_2m_min, i);
    bySeason.set(y, s);
  });
  const complete = [...bySeason.values()].filter((s) => [s.snow, s.tMax, s.tMin].every((xs) => xs.every((v) => v !== null))) as {
    snow: number[]; tMax: number[]; tMin: number[];
  }[];
  if (!complete.length) return null;
  const n = complete.length;
  const mean = (pick: (s: (typeof complete)[number]) => number) => complete.reduce((sum, s) => sum + pick(s), 0) / n;
  const rawSnow = Array.from({ length: SEASON_DAYS }, (_, d) => mean((s) => s.snow[d]!));
  const byDay = rawSnow.map((_, d) => {
    const lo = Math.max(0, d - SMOOTH);
    const hi = Math.min(SEASON_DAYS - 1, d + SMOOTH);
    const win = rawSnow.slice(lo, hi + 1);
    return {
      snowCm: round1(win.reduce((a, b) => a + b, 0) / win.length),
      tMax: round1(mean((s) => s.tMax[d]!)),
      tMin: round1(mean((s) => s.tMin[d]!)),
    };
  });
  const running = complete.map(() => 0);
  const cum = Array.from({ length: SEASON_DAYS }, (_, d) => {
    complete.forEach((s, i) => (running[i]! += s.snow[d]!));
    return {
      mean: round1(running.reduce((a, b) => a + b, 0) / n),
      min: round1(Math.min(...running)),
      max: round1(Math.max(...running)),
    };
  });
  return { seasons: n, byDay, cum };
}

/** The past seasons the normals come from: October of the first to May of the last. */
export function normalsRange(today: string): [string, string] {
  const y = seasonStartYear(today);
  return [`${y - HISTORY_SEASONS}-10-01`, `${y}-05-31`];
}

const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);

/**
 * @param normals from computeNormals, or null when the history couldn't be loaded
 * @param season this season's daily history so far (October 1 to today), if any
 */
export function buildOutlook(
  forecast: ForecastResponse, normals: Normals | null, season: HistoryResponse | null, today: string, past: SeasonSeries[] = [],
): Outlook {
  const { current, days } = parseForecast(forecast);
  const startYear = seasonStartYear(today);
  const normalOn = (date: string): DayNormal | undefined => {
    const d = seasonDay(date, startYear);
    return normals && d >= 0 && d < SEASON_DAYS ? normals.byDay[d] : undefined;
  };
  const withNormals = days.map((d) => {
    const normal = normalOn(d.date);
    return normal ? { ...d, normal } : d;
  });

  const total = (ds: OutlookDay[]) => round1(ds.reduce((s, d) => s + (d.snowCm ?? 0), 0));
  const normalTotal = (ds: OutlookDay[]) =>
    ds.length && ds.every((d) => d.normal) ? round1(ds.reduce((s, d) => s + d.normal!.snowCm, 0)) : null;
  const pastDays = withNormals.filter((d) => d.kind === 'past');
  const nextDays = withNormals.filter((d) => d.kind === 'forecast');

  return {
    current,
    days: withNormals,
    normals,
    season: normals ? seasonSoFar(season, days, normals, startYear, today) : null,
    past: { snowCm: total(pastDays), normalCm: normalTotal(pastDays) },
    next: { snowCm: total(nextDays), normalCm: normalTotal(nextDays) },
    history:
      season || past.length
        ? buildSeasonHistory(season ? parseSeason(season, startYear) : null, past, normals, withNormals, startYear, today)
        : null,
  };
}

/**
 * This season's snowfall since October 1: the history up to today, with the
 * forecast's figures for recent days the history doesn't have yet, then the
 * forecast carried on as a projection.
 */
function seasonSoFar(history: HistoryResponse | null, days: OutlookDay[], normals: Normals, startYear: number, today: string): Outlook['season'] {
  const todayIdx = seasonDay(today, startYear);
  if (todayIdx < 0 || todayIdx >= SEASON_DAYS) return null;
  const daily = new Map<string, number>();
  history?.daily.time.forEach((date, i) => {
    const v = val(history.daily.snowfall_sum, i);
    if (v !== null && seasonStartYear(date) === startYear) daily.set(date, v);
  });
  for (const d of days) {
    if (d.kind !== 'forecast' && d.snowCm !== null && !daily.has(d.date)) daily.set(d.date, d.snowCm);
  }
  const forecastByDate = new Map(days.filter((d) => d.kind === 'forecast').map((d) => [d.date, d.snowCm ?? 0]));
  const last = Math.min(SEASON_DAYS - 1, todayIdx + forecastByDate.size);
  const cum: CumPoint[] = [];
  let sum = 0;
  for (let day = 0; day <= last; day++) {
    const date = addDays(`${startYear}-10-01`, day);
    const n = normals.cum[day]!;
    const point: CumPoint = { day, date, normal: n.mean, min: n.min, max: n.max };
    if (day <= todayIdx) {
      sum += daily.get(date) ?? 0;
      point.actual = round1(sum);
      if (day === todayIdx) point.projected = round1(sum);
    } else {
      sum += forecastByDate.get(date) ?? 0;
      point.projected = round1(sum);
    }
    cum.push(point);
  }
  const at = normals.cum[todayIdx]!;
  return { soFarCm: cum[todayIdx]!.actual!, normalCm: at.mean, minCm: at.min, maxCm: at.max, cum };
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
export interface OutlookDeps {
  fetchFn: (url: string) => Promise<Response>;
  storage: StorageLike | null;
  now: () => Date;
}

const DAY_MS = 864e5;

async function fetchJson<T>(url: string, deps: OutlookDeps): Promise<T> {
  const res = await deps.fetchFn(url);
  if (!res.ok) throw new Error(`Open-Meteo request failed (HTTP ${res.status})`);
  return (await res.json()) as T;
}

async function cachedJson<T>(key: string, ttl: number, deps: OutlookDeps, load: () => Promise<T>): Promise<T> {
  const now = deps.now().getTime();
  try {
    const hit = JSON.parse(deps.storage?.getItem(key) ?? 'null') as { savedAt: number; data: T } | null;
    if (hit && now - hit.savedAt < ttl) return hit.data;
  } catch {
    // Corrupt entry: fetch again.
  }
  const data = await load();
  try {
    deps.storage?.setItem(key, JSON.stringify({ savedAt: now, data }));
  } catch {
    // Storage full or blocked: caching is best effort.
  }
  return data;
}

/** Normals saved in the repo (public/data/normals/<id>.json), or null when there are none for this season. */
async function savedNormals(id: string, startYear: number, deps: OutlookDeps): Promise<Normals | null> {
  try {
    const res = await deps.fetchFn(`./data/normals/${id}.json`);
    return res.ok ? fromNormalsFile(await res.json(), id, startYear) : null;
  } catch {
    return null;
  }
}

/**
 * The outlook for one place. Normals come from the repo when saved there;
 * otherwise from 10 seasons of history (the one large request), cached for 30
 * days. Also cached in localStorage: the forecast for an hour, this
 * season's history for a day, and the last three seasons' November to March
 * for 30 days. Without history it still has the forecast.
 */
export async function loadOutlook(id: string, p: Point, today: string, deps: OutlookDeps): Promise<Outlook> {
  const startYear = seasonStartYear(today);
  const [from, to] = normalsRange(today);
  const seasonFrom = `${startYear}-10-01`;
  const [forecast, normals, season, past] = await Promise.all([
    cachedJson<ForecastResponse>(`snowinfo:outlook:${id}`, FORECAST_TTL_MS, deps, () => fetchJson(forecastUrl(p), deps)),
    savedNormals(id, startYear, deps).then(
      (saved) =>
        saved ??
        cachedJson<Normals | null>(`snowinfo:normals:${id}:${startYear}`, NORMALS_TTL_MS, deps, async () =>
          computeNormals(await fetchJson<HistoryResponse>(historyUrl(p, from, to), deps), startYear),
        ).catch(() => null),
    ),
    today >= seasonFrom
      ? cachedJson<HistoryResponse>(`snowinfo:season:v2:${id}`, DAY_MS, deps, () => fetchJson(seasonHistoryUrl(p, seasonFrom, today), deps)).catch(() => null)
      : Promise.resolve(null),
    pastSeasons(id, p, startYear, deps),
  ]);
  return buildOutlook(forecast, normals, season, today, past);
}

/** The last three seasons' November to March, one request each; a season that fails or is empty is left out. */
async function pastSeasons(id: string, p: Point, startYear: number, deps: OutlookDeps): Promise<SeasonSeries[]> {
  const years = Array.from({ length: PAST_SEASONS }, (_, k) => startYear - 1 - k);
  const loaded = await Promise.all(
    years.map((y) =>
      cachedJson<SeasonSeries>(`snowinfo:winter:${id}:${y}`, NORMALS_TTL_MS, deps, async () => {
        const [from, to] = windowRange(y);
        const s = parseSeason(await fetchJson<HistoryResponse>(seasonHistoryUrl(p, from, to), deps), y);
        // Don't cache an empty answer for a month.
        if (!s.snowCm.some((v) => v !== null)) throw new Error('no data');
        return s;
      }).catch(() => null),
    ),
  );
  return loaded.filter((s): s is SeasonSeries => s !== null);
}
