/**
 * The main ski months, November 1 to March 31, for this season and the last
 * three, side by side: snowfall, snow depth and temperature per day, from the
 * Open-Meteo historical weather API (ERA5). Also the season summary on the
 * resort page: when the snow is usually deep enough to open, and how long it
 * stays that way.
 */
import { daysBetween } from '../date';
import type { Season } from '../types';
import type { HistoryResponse, Normals, OutlookDay } from './outlook';
import { THRESHOLDS } from './status';

/** Past seasons compared with this one. */
export const PAST_SEASONS = 3;
/** Months in the window, in order. */
export const WINDOW_MONTHS = [11, 12, 1, 2, 3] as const;
export type WindowMonth = (typeof WINDOW_MONTHS)[number];
const MONTH_DAYS: Record<WindowMonth, number> = { 11: 30, 12: 31, 1: 31, 2: 28, 3: 31 };
/** November 1 to March 31: 151 days. February 29 is left out, so every season lines up day by day. */
export const WINDOW_DAYS = 151;
/** Season days (from October 1) before November 1. */
const OCTOBER_DAYS = 31;
/** Snow must stay this deep for this many days in a row to count as deep enough to open. */
export const OPEN_RUN_DAYS = 3;

type Num = number | null;
type Point = { lat: number; lon: number };

/** First window index of each month. */
export const MONTH_START: Record<WindowMonth, number> = (() => {
  const out = {} as Record<WindowMonth, number>;
  let i = 0;
  for (const m of WINDOW_MONTHS) {
    out[m] = i;
    i += MONTH_DAYS[m];
  }
  return out;
})();

/** Index of a date in its season's window (0 = November 1), or null outside it and on February 29. */
export function windowIndex(date: string): number | null {
  const m = Number(date.slice(5, 7)) as WindowMonth;
  const d = Number(date.slice(8, 10));
  if (!(m in MONTH_DAYS) || d > MONTH_DAYS[m]) return null;
  return MONTH_START[m] + d - 1;
}

/** The date at a window index, for the season starting in `startYear`. */
export function windowDate(startYear: number, i: number): string {
  for (const m of [...WINDOW_MONTHS].reverse()) {
    if (i >= MONTH_START[m]) {
      const y = m >= 11 ? startYear : startYear + 1;
      return `${y}-${String(m).padStart(2, '0')}-${String(i - MONTH_START[m] + 1).padStart(2, '0')}`;
    }
  }
  throw new RangeError(`window index ${i}`);
}

/** The window month a window index falls in. */
export const monthAt = (i: number): WindowMonth => [...WINDOW_MONTHS].reverse().find((m) => i >= MONTH_START[m])!;

/** One season's November to March, one value per window day; null where there is no data (yet). */
export interface SeasonSeries {
  /** 2025 for the 2025-26 season. */
  startYear: number;
  snowCm: Num[];
  /** Mean of the day's high and low, °C. */
  tMeanC: Num[];
  /** Day's mean snow depth, cm. */
  depthCm: Num[];
}

/** Daily snowfall and temperatures, and hourly snow depth, between two dates. */
export function seasonHistoryUrl(p: Point, from: string, to: string): string {
  const q = new URLSearchParams({
    latitude: p.lat.toFixed(4),
    longitude: p.lon.toFixed(4),
    start_date: from,
    end_date: to,
    daily: 'snowfall_sum,temperature_2m_max,temperature_2m_min',
    hourly: 'snow_depth',
    timezone: 'Asia/Tokyo',
  });
  return `https://archive-api.open-meteo.com/v1/archive?${q.toString().replace(/%2C/g, ',')}`;
}

/** The dates to fetch for a past season's window. */
export const windowRange = (startYear: number): [string, string] => [`${startYear}-11-01`, `${startYear + 1}-03-31`];

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const round1 = (n: number) => Math.round(n * 10) / 10;

/** A season's window from an archive response; days outside the window or the season are ignored. */
export function parseSeason(history: HistoryResponse, startYear: number): SeasonSeries {
  const s: SeasonSeries = {
    startYear,
    snowCm: Array<Num>(WINDOW_DAYS).fill(null),
    tMeanC: Array<Num>(WINDOW_DAYS).fill(null),
    depthCm: Array<Num>(WINDOW_DAYS).fill(null),
  };
  const inSeason = (date: string) => {
    const i = windowIndex(date);
    return i !== null && windowDate(startYear, i) === date ? i : null;
  };
  const d = history.daily;
  d.time.forEach((date, k) => {
    const i = inSeason(date);
    if (i === null) return;
    const snow = d.snowfall_sum[k];
    const hi = d.temperature_2m_max[k];
    const lo = d.temperature_2m_min[k];
    if (fin(snow)) s.snowCm[i] = round1(snow);
    if (fin(hi) && fin(lo)) s.tMeanC[i] = round1((hi + lo) / 2);
  });
  const sums = new Map<number, { sum: number; n: number }>();
  history.hourly?.time.forEach((time, k) => {
    const i = inSeason(time.slice(0, 10));
    const v = history.hourly!.snow_depth[k];
    if (i === null || !fin(v)) return;
    const acc = sums.get(i) ?? { sum: 0, n: 0 };
    acc.sum += v;
    acc.n += 1;
    sums.set(i, acc);
  });
  for (const [i, { sum, n }] of sums) s.depthCm[i] = Math.round((sum / n) * 100);
  return s;
}

/** Fills days the archive doesn't have yet (the last few) from the forecast's past days and today. */
export function withRecentDays(s: SeasonSeries, days: OutlookDay[]): SeasonSeries {
  const out = { ...s, snowCm: [...s.snowCm], tMeanC: [...s.tMeanC] };
  for (const d of days) {
    if (d.kind === 'forecast') continue;
    const i = windowIndex(d.date);
    if (i === null || windowDate(s.startYear, i) !== d.date) continue;
    if (out.snowCm[i] === null && d.snowCm !== null) out.snowCm[i] = round1(d.snowCm);
    if (out.tMeanC[i] === null && d.tMax !== null && d.tMin !== null) out.tMeanC[i] = round1((d.tMax + d.tMin) / 2);
  }
  return out;
}

/** The 10-season normals, cut to the window. */
export interface WindowNormal {
  seasons: number;
  snowCm: number[];
  tMeanC: number[];
}

export function windowNormal(n: Normals): WindowNormal {
  const days = n.byDay.slice(OCTOBER_DAYS, OCTOBER_DAYS + WINDOW_DAYS);
  return { seasons: n.seasons, snowCm: days.map((d) => d.snowCm), tMeanC: days.map((d) => round1((d.tMax + d.tMin) / 2)) };
}

export interface SeasonHistory {
  /** This season's window up to today (and nulls after). */
  thisSeason: SeasonSeries | null;
  /** Forecast snowfall by window index, after today. */
  forecastCm: Num[];
  /** Index of today in the window, or null outside it. */
  todayIndex: number | null;
  /** The last three seasons, newest first; any that failed to load are left out. */
  past: SeasonSeries[];
  normal: WindowNormal | null;
}

export function buildSeasonHistory(
  thisSeason: SeasonSeries | null, past: SeasonSeries[], normals: Normals | null, days: OutlookDay[], startYear: number, today: string,
): SeasonHistory {
  const todayI = windowIndex(today);
  const todayIndex = todayI !== null && windowDate(startYear, todayI) === today ? todayI : null;
  const forecastCm = Array<Num>(WINDOW_DAYS).fill(null);
  for (const d of days) {
    const i = windowIndex(d.date);
    if (d.kind === 'forecast' && i !== null && windowDate(startYear, i) === d.date) forecastCm[i] = d.snowCm;
  }
  const filled = thisSeason ? withRecentDays(thisSeason, days) : null;
  return {
    thisSeason: filled && filled.snowCm.some((v) => v !== null) ? filled : null,
    forecastCm,
    todayIndex,
    past: [...past].sort((a, b) => b.startYear - a.startYear),
    normal: normals ? windowNormal(normals) : null,
  };
}

/* ---------- The values the chart draws ---------- */

export const METRICS = ['cumulative', 'weekly', 'depth', 'temp'] as const;
export type Metric = (typeof METRICS)[number];

/** Snowfall since November 1, up to the last day with data. */
export function cumulative(xs: Num[]): Num[] {
  let sum = 0;
  let last = -1;
  xs.forEach((v, i) => v !== null && (last = i));
  return xs.map((v, i) => {
    if (i > last) return null;
    sum += v ?? 0;
    return round1(sum);
  });
}

/** Snowfall over the 7 days ending on each day (fewer at the start); null until a week has data. */
export function weekly(xs: Num[]): Num[] {
  return xs.map((v, i) => {
    if (v === null) return null;
    const win = xs.slice(Math.max(0, i - 6), i + 1);
    return round1(win.reduce<number>((s, x) => s + (x ?? 0), 0));
  });
}

/** 7-day running mean, so a single cold day doesn't make a spike. */
export function smooth(xs: Num[]): Num[] {
  return xs.map((v, i) => {
    if (v === null) return null;
    const win = xs.slice(Math.max(0, i - 3), i + 4).filter(fin);
    return round1(win.reduce((s, x) => s + x, 0) / win.length);
  });
}

export function seriesFor(metric: Metric, s: SeasonSeries): Num[] {
  if (metric === 'cumulative') return cumulative(s.snowCm);
  if (metric === 'weekly') return weekly(s.snowCm);
  if (metric === 'depth') return s.depthCm;
  return smooth(s.tMeanC);
}

/** The normal for a metric; snow depth has none. */
export function normalFor(metric: Metric, n: WindowNormal): number[] | null {
  if (metric === 'cumulative') return cumulative(n.snowCm) as number[];
  if (metric === 'weekly') return weekly(n.snowCm) as number[];
  if (metric === 'temp') return smooth(n.tMeanC) as number[];
  return null;
}

/** This season's snowfall carried on with the forecast, from today. */
export function projectedCumulative(h: SeasonHistory): Num[] {
  const out = Array<Num>(WINDOW_DAYS).fill(null);
  if (!h.thisSeason || h.todayIndex === null) return out;
  let sum = cumulative(h.thisSeason.snowCm)[h.todayIndex] ?? null;
  if (sum === null) return out;
  out[h.todayIndex] = sum;
  for (let i = h.todayIndex + 1; i < WINDOW_DAYS && h.forecastCm[i] !== null; i++) {
    sum = round1(sum + (h.forecastCm[i] ?? 0));
    out[i] = sum;
  }
  return out;
}

/* ---------- The season summary ---------- */

/** First day the snow is deep enough to open and stays so for OPEN_RUN_DAYS days, or null. */
export function deepEnoughFrom(depth: Num[], cm = THRESHOLDS.openDepthCm): number | null {
  for (let i = 0; i + OPEN_RUN_DAYS <= depth.length; i++) {
    if (depth.slice(i, i + OPEN_RUN_DAYS).every((v) => v !== null && v >= cm)) return i;
  }
  return null;
}

/** Days in the window with snow deep enough to open. */
export const deepDays = (depth: Num[], cm = THRESHOLDS.openDepthCm): number => depth.filter((v) => v !== null && v >= cm).length;

const total = (xs: Num[], upTo = WINDOW_DAYS - 1) => round1(xs.slice(0, upTo + 1).reduce<number>((s, x) => s + (x ?? 0), 0));
const hasDepth = (s: SeasonSeries) => s.depthCm.filter(fin).length > WINDOW_DAYS / 2;

export interface PastSeasonSummary {
  startYear: number;
  /** First date the snow was deep enough, or null if it never was (or there is no depth data). */
  deepFrom: string | null;
  /** Days with snow deep enough, Nov to Mar; null without depth data. */
  deepDays: number | null;
  /** Snowfall from November 1 to the same date as today (to March 31 off-season). */
  toDateCm: number;
  /** Snowfall over the whole window. */
  totalCm: number;
}

export interface SeasonSummary {
  /** The resort's planned dates this season, from the source list. */
  planned: (Season & { days: number; daysToOpen: number }) | null;
  /** Usual date the snow gets deep enough, averaged over the past seasons, as a date this season. */
  usualDeepFrom: string | null;
  /** This season: the date the snow got deep enough, if it has. */
  deepFrom: string | null;
  /** Average days of snow deep enough, Nov to Mar, over the past seasons. */
  avgDeepDays: number | null;
  /** This season's snowfall since November 1, or null before the window. */
  toDateCm: number | null;
  past: PastSeasonSummary[];
  /** Mean snowfall to date over the past seasons. */
  pastToDateCm: number | null;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function summarize(h: SeasonHistory, season: Season | null, startYear: number, today: string): SeasonSummary {
  // Before November the comparison is with nothing yet; from April, with whole windows.
  const upTo = h.todayIndex ?? (today < `${startYear}-11-01` ? -1 : WINDOW_DAYS - 1);
  const past: PastSeasonSummary[] = h.past.map((s) => {
    const deep = hasDepth(s) ? deepEnoughFrom(s.depthCm) : null;
    return {
      startYear: s.startYear,
      deepFrom: deep === null ? null : windowDate(s.startYear, deep),
      deepDays: hasDepth(s) ? deepDays(s.depthCm) : null,
      toDateCm: upTo < 0 ? 0 : total(s.snowCm, upTo),
      totalCm: total(s.snowCm),
    };
  });
  const deepIdx = h.past.filter(hasDepth).map((s) => deepEnoughFrom(s.depthCm)).filter((i): i is number => i !== null);
  const usual = mean(deepIdx);
  const avgDays = mean(past.flatMap((p) => (p.deepDays === null ? [] : [p.deepDays])));
  const thisDeep = h.thisSeason ? deepEnoughFrom(h.thisSeason.depthCm) : null;
  return {
    planned: season
      ? { ...season, days: daysBetween(season.plannedOpen, season.plannedClose) + 1, daysToOpen: daysBetween(today, season.plannedOpen) }
      : null,
    usualDeepFrom: usual === null ? null : windowDate(startYear, Math.round(usual)),
    deepFrom: thisDeep === null || !h.thisSeason ? null : windowDate(h.thisSeason.startYear, thisDeep),
    avgDeepDays: avgDays === null ? null : Math.round(avgDays),
    toDateCm: h.thisSeason && upTo >= 0 ? total(h.thisSeason.snowCm, upTo) : null,
    past,
    pastToDateCm: upTo < 0 || !past.length ? null : round1(mean(past.map((p) => p.toDateCm))!),
  };
}
