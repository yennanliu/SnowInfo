import type { HistoryResponse, OutlookDay } from './outlook';
import {
  buildSeasonHistory, cumulative, deepDays, deepEnoughFrom, monthAt, MONTH_START, normalFor, parseSeason, projectedCumulative,
  seasonHistoryUrl, seriesFor, summarize, weekly, WINDOW_DAYS, windowDate, windowIndex, windowNormal, type SeasonSeries,
} from './seasonHistory';

const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);
const range = (from: string, to: string) => {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};

/** A season's archive answer: `snow(date)` cm a day, and a depth in metres for every hour. */
function archive(from: string, to: string, snow: (d: string) => number, depthM: (d: string) => number): HistoryResponse {
  const time = range(from, to);
  const hours = time.flatMap((d) => Array.from({ length: 24 }, (_, h) => `${d}T${String(h).padStart(2, '0')}:00`));
  return {
    daily: { time, snowfall_sum: time.map(snow), temperature_2m_max: time.map(() => 2), temperature_2m_min: time.map(() => -8) },
    hourly: { time: hours, snow_depth: hours.map((h) => depthM(h.slice(0, 10))) },
  };
}

/** A whole past season whose snow is 30 cm deep or more from `deepFrom` to `deepTo`. */
function season(startYear: number, deepFrom: string, deepTo: string, snowCm = 2): SeasonSeries {
  return parseSeason(
    archive(`${startYear}-11-01`, `${startYear + 1}-03-31`, () => snowCm, (d) => (d >= deepFrom && d <= deepTo ? 0.8 : 0.1)),
    startYear,
  );
}

describe('the November to March window', () => {
  it('numbers days from November 1, without February 29', () => {
    expect(WINDOW_DAYS).toBe(151);
    expect(windowIndex('2026-11-01')).toBe(0);
    expect(windowIndex('2027-01-01')).toBe(61);
    expect(windowIndex('2028-02-29')).toBeNull();
    expect(windowIndex('2027-03-31')).toBe(150);
    expect(windowIndex('2027-04-01')).toBeNull();
    expect(windowIndex('2026-10-31')).toBeNull();
    expect(windowDate(2026, 0)).toBe('2026-11-01');
    expect(windowDate(2026, 61)).toBe('2027-01-01');
    expect(windowDate(2023, 150)).toBe('2024-03-31');
    expect(monthAt(MONTH_START[2])).toBe(2);
    expect(monthAt(MONTH_START[2] - 1)).toBe(1);
  });

  it('asks the archive for daily snowfall and temperatures and hourly snow depth', () => {
    const url = seasonHistoryUrl({ lat: 43.34, lon: 142.36 }, '2025-11-01', '2026-03-31');
    expect(url).toContain('archive-api.open-meteo.com/v1/archive?');
    expect(url).toContain('start_date=2025-11-01&end_date=2026-03-31');
    expect(url).toContain('daily=snowfall_sum,temperature_2m_max,temperature_2m_min');
    expect(url).toContain('hourly=snow_depth');
  });
});

describe('parseSeason', () => {
  it('reads snowfall, the mean temperature and the mean depth of each day', () => {
    const s = parseSeason(archive('2025-10-25', '2025-11-03', () => 1.26, () => 0.42), 2025);
    expect(s.snowCm.slice(0, 3)).toEqual([1.3, 1.3, 1.3]);
    expect(s.tMeanC[0]).toBe(-3);
    expect(s.depthCm[2]).toBe(42);
    // Days after the data are unknown, not zero.
    expect(s.snowCm[3]).toBeNull();
  });

  it('ignores another season’s dates and missing values', () => {
    const h = archive('2024-11-01', '2024-11-02', () => 1, () => 0.5);
    h.daily.snowfall_sum[1] = null;
    expect(parseSeason(h, 2025).snowCm.every((v) => v === null)).toBe(true);
    expect(parseSeason(h, 2024).snowCm.slice(0, 2)).toEqual([1, null]);
  });

  it('copes with an answer without hourly data', () => {
    const { daily } = archive('2025-11-01', '2025-11-02', () => 1, () => 0);
    expect(parseSeason({ daily }, 2025).depthCm.every((v) => v === null)).toBe(true);
  });
});

describe('chart values', () => {
  it('adds up snowfall, stopping at the last day with data', () => {
    expect(cumulative([1, null, 2, null, null])).toEqual([1, 1, 3, null, null]);
  });

  it('sums each day’s last 7 days', () => {
    expect(weekly([1, 1, 1, 1, 1, 1, 1, 1, null])).toEqual([1, 2, 3, 4, 5, 6, 7, 7, null]);
  });

  it('draws snow depth as it is and has no normal for it', () => {
    const s = season(2025, '2025-12-10', '2026-03-20');
    expect(seriesFor('depth', s)).toBe(s.depthCm);
    const normal = windowNormal({ seasons: 10, byDay: Array.from({ length: 243 }, () => ({ snowCm: 1, tMax: 0, tMin: -6 })), cum: [] });
    expect(normal.snowCm).toHaveLength(WINDOW_DAYS);
    expect(normal.tMeanC[0]).toBe(-3);
    expect(normalFor('depth', normal)).toBeNull();
    expect(normalFor('cumulative', normal)?.at(-1)).toBe(151);
  });
});

describe('deep enough to open', () => {
  it('needs 30 cm three days in a row', () => {
    expect(deepEnoughFrom([40, 10, 30, 31, 29, 30, 30, 35])).toBe(5);
    expect(deepEnoughFrom([40, 40, null, 40])).toBeNull();
    expect(deepDays([40, 10, 30, null])).toBe(2);
  });
});

describe('summarize', () => {
  const day = (date: string, kind: OutlookDay['kind'], snowCm: number): OutlookDay => ({
    date, kind, snowCm, code: null, tMax: -1, tMin: -7, precipMm: null, gustKmh: null,
  });
  const past = [
    season(2023, '2023-12-01', '2024-03-31'), // 122 days
    season(2025, '2025-12-11', '2026-03-31'), // 111 days
    season(2024, '2024-12-21', '2025-03-31'), // 101 days
  ];
  // This season to December 5 from the archive; the forecast fills December 6 and 7 and runs on.
  const thisSeason = parseSeason(archive('2026-10-01', '2026-12-05', () => 1, (d) => (d >= '2026-12-03' ? 0.35 : 0)), 2026);
  const days = [day('2026-12-06', 'past', 4), day('2026-12-07', 'today', 6), day('2026-12-08', 'forecast', 10), day('2026-12-09', 'forecast', 5)];
  const h = buildSeasonHistory(thisSeason, past, null, days, 2026, '2026-12-07');
  const season2026 = { plannedOpen: '2026-12-19', plannedClose: '2027-03-22', approximate: false };

  it('orders past seasons newest first and fills recent days from the forecast', () => {
    expect(h.past.map((s) => s.startYear)).toEqual([2025, 2024, 2023]);
    expect(h.todayIndex).toBe(36);
    expect(h.thisSeason?.snowCm.slice(34, 38)).toEqual([1, 4, 6, null]);
    expect(projectedCumulative(h).slice(36, 39)).toEqual([45, 55, 60]);
  });

  it('gives the planned dates, the usual date the snow is deep enough and how long it stays', () => {
    const s = summarize(h, season2026, 2026, '2026-12-07');
    expect(s.planned).toMatchObject({ plannedOpen: '2026-12-19', days: 94, daysToOpen: 12 });
    expect(s.usualDeepFrom).toBe('2026-12-11');
    expect(s.past.map((p) => p.deepFrom)).toEqual(['2025-12-11', '2024-12-21', '2023-12-01']);
    expect(s.avgDeepDays).toBe(111);
    // 35 cm from December 3 to 5: three days in a row.
    expect(s.deepFrom).toBe('2026-12-03');
  });

  it('compares snowfall to date with the same date in past seasons', () => {
    const s = summarize(h, null, 2026, '2026-12-07');
    expect(s.planned).toBeNull();
    // 35 days of 1 cm, then 4 and 6.
    expect(s.toDateCm).toBe(45);
    expect(s.past[0]).toMatchObject({ toDateCm: 74, totalCm: 302 });
    expect(s.pastToDateCm).toBe(74);
  });

  it('compares whole winters off-season, and nothing before November', () => {
    const april = summarize(buildSeasonHistory(null, past, null, [], 2026, '2027-04-10'), null, 2026, '2027-04-10');
    expect(april.pastToDateCm).toBe(302);
    expect(april.toDateCm).toBeNull();
    const october = summarize(buildSeasonHistory(null, past, null, [], 2027, '2027-10-10'), null, 2027, '2027-10-10');
    expect(october.pastToDateCm).toBeNull();
  });

  it('has no usual date without snow depth data', () => {
    const noDepth = past.map((s) => ({ ...s, depthCm: s.depthCm.map(() => null) }));
    const s = summarize(buildSeasonHistory(null, noDepth, null, [], 2026, '2026-12-07'), null, 2026, '2026-12-07');
    expect(s.usualDeepFrom).toBeNull();
    expect(s.avgDeepDays).toBeNull();
  });
});
