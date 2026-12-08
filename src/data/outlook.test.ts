import {
  buildOutlook, computeNormals, forecastUrl, historyUrl, loadOutlook, normalsRange, seasonDay, seasonStartYear,
  type ForecastResponse, type HistoryResponse,
} from './outlook';
import { toNormalsFile } from './normals';

const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);

/** Daily history from one date to another, with snowfall from `snow(date)`. */
function history(from: string, to: string, snow: (date: string) => number | null = () => 1): HistoryResponse {
  const time: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) time.push(d);
  return {
    daily: {
      time,
      snowfall_sum: time.map(snow),
      temperature_2m_max: time.map(() => 0),
      temperature_2m_min: time.map(() => -10),
    },
  };
}

// Ten seasons, 2016-17 to 2025-26: 1 cm a day, except 2 cm a day in 2024-25.
const tenSeasons = history('2016-10-01', '2026-05-31', (d) => (seasonStartYear(d) === 2024 ? 2 : 1));

function forecast(firstDay: string, snowPerDay: number): ForecastResponse {
  const time = Array.from({ length: 29 }, (_, i) => addDays(firstDay, i));
  const same = <T,>(v: T) => time.map(() => v);
  return {
    current: {
      time: '2026-12-07T14:45', temperature_2m: -2.9, apparent_temperature: -6.6, weather_code: 73,
      wind_speed_10m: 4.2, wind_direction_10m: 355, relative_humidity_2m: 64,
    },
    daily: {
      time, weather_code: same(71), temperature_2m_max: same(-1), temperature_2m_min: same(-8),
      snowfall_sum: same(snowPerDay), precipitation_sum: same(2), wind_gusts_10m_max: same(30),
    },
  };
}

describe('seasons', () => {
  it('starts in July and counts days from October 1', () => {
    expect(seasonStartYear('2026-12-07')).toBe(2026);
    expect(seasonStartYear('2027-03-01')).toBe(2026);
    expect(seasonStartYear('2026-06-30')).toBe(2025);
    expect(seasonDay('2026-10-01', 2026)).toBe(0);
    expect(seasonDay('2026-12-07', 2026)).toBe(67);
  });

  it('takes the normals from the 10 seasons before this one', () => {
    expect(normalsRange('2026-12-07')).toEqual(['2016-10-01', '2026-05-31']);
  });
});

describe('urls', () => {
  it('asks for 14 past days, today and 14 forecast days in Japan time', () => {
    const u = new URL(forecastUrl({ lat: 43.34, lon: 142.36 }));
    expect(u.host).toBe('api.open-meteo.com');
    expect(u.searchParams.get('past_days')).toBe('14');
    expect(u.searchParams.get('forecast_days')).toBe('15');
    expect(u.searchParams.get('daily')).toContain('snowfall_sum');
    expect(u.searchParams.get('timezone')).toBe('Asia/Tokyo');
  });

  it('asks the archive for a date range', () => {
    const u = new URL(historyUrl({ lat: 43.34, lon: 142.36 }, '2016-10-01', '2026-05-31'));
    expect(u.host).toBe('archive-api.open-meteo.com');
    expect([u.searchParams.get('start_date'), u.searchParams.get('end_date')]).toEqual(['2016-10-01', '2026-05-31']);
  });
});

describe('computeNormals', () => {
  it('averages each season day and tracks the spread of season totals', () => {
    const n = computeNormals(tenSeasons, 2026)!;
    expect(n.seasons).toBe(10);
    expect(n.byDay[0]).toEqual({ snowCm: 1.1, tMax: 0, tMin: -10 });
    expect(n.cum[9]).toEqual({ mean: 11, min: 10, max: 20 });
  });

  it('leaves out seasons with missing days, and this season', () => {
    const gappy = history('2016-10-01', '2026-12-07', (d) => (d === '2020-01-15' ? null : 1));
    expect(computeNormals(gappy, 2026)!.seasons).toBe(9);
  });

  it('is null without a complete season', () => {
    expect(computeNormals(history('2026-10-01', '2026-12-07'), 2026)).toBeNull();
  });
});

describe('buildOutlook', () => {
  const normals = computeNormals(tenSeasons, 2026);
  // History so far: October 1 to December 5 (the archive lags a couple of days).
  const season = history('2026-10-01', '2026-12-05');
  const o = buildOutlook(forecast('2026-11-23', 2), normals, season, '2026-12-07');

  it('reads current weather and marks past, today and forecast days', () => {
    expect(o.current).toEqual({ tempC: -2.9, feelsC: -6.6, code: 73, windKmh: 4.2, windFrom: 355, humidity: 64 });
    expect(o.days.map((d) => d.kind).filter((k) => k === 'past')).toHaveLength(14);
    expect(o.days[14]).toMatchObject({ date: '2026-12-07', kind: 'today', snowCm: 2, normal: { snowCm: 1.1 } });
  });

  it('compares the window with normal', () => {
    expect(o.past).toEqual({ snowCm: 28, normalCm: 15.4 });
    expect(o.next).toEqual({ snowCm: 28, normalCm: 15.4 });
  });

  it('adds up the season so far, filling recent days from the forecast, then projects ahead', () => {
    // 66 days at 1 cm, then Dec 6 and 7 at 2 cm from the forecast model.
    expect(o.season).toMatchObject({ soFarCm: 70, normalCm: 74.8, minCm: 68, maxCm: 136 });
    const cum = o.season!.cum;
    expect(cum).toHaveLength(68 + 14);
    expect(cum[67]).toMatchObject({ date: '2026-12-07', actual: 70, projected: 70 });
    expect(cum.at(-1)).toMatchObject({ date: '2026-12-21', projected: 98 });
    expect(cum.at(-1)!.actual).toBeUndefined();
  });

  it('still has the forecast without history', () => {
    const bare = buildOutlook(forecast('2026-11-23', 2), null, null, '2026-12-07');
    expect(bare.season).toBeNull();
    expect(bare.next).toEqual({ snowCm: 28, normalCm: null });
    expect(bare.days[0]!.normal).toBeUndefined();
  });

  it('has no season comparison in summer', () => {
    const summer = buildOutlook(forecast('2026-07-01', 0), normals, null, '2026-07-15');
    expect(summer.season).toBeNull();
    expect(summer.next.normalCm).toBeNull();
  });
});

describe('loadOutlook', () => {
  const store = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  const ok = (body: unknown) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) } as Response);
  const fetchFn = vi.fn((url: string) => {
    if (url.startsWith('./data/normals/')) return Promise.resolve({ ok: false, status: 404 } as Response);
    if (url.includes('api.open-meteo.com/v1/forecast')) return ok(forecast('2026-11-23', 2));
    const winter = /start_date=(\d{4})-11-01/.exec(url);
    if (winter) return ok(history(`${winter[1]}-11-01`, `${Number(winter[1]) + 1}-03-31`, () => 3));
    return ok(url.includes('start_date=2016') ? tenSeasons : history('2026-10-01', '2026-12-05'));
  });
  const deps = (storage = store()) => ({ fetchFn, storage, now: () => new Date('2026-12-07T05:00:00Z') });

  beforeEach(() => {
    fetchFn.mockClear();
  });

  it('loads the forecast, the normals and this season, then serves them from the cache', async () => {
    const d = deps();
    const o = await loadOutlook('furano', { lat: 43.34, lon: 142.36 }, '2026-12-07', d);
    expect(o.season?.soFarCm).toBe(70);
    // Saved normals (none here), then forecast, history, this season and the last three seasons' winters.
    expect(fetchFn).toHaveBeenCalledTimes(7);
    expect(o.history?.past.map((s) => s.startYear)).toEqual([2025, 2024, 2023]);
    expect(o.history?.past[0]?.snowCm[0]).toBe(3);
    expect(fetchFn).toHaveBeenCalledWith(expect.stringContaining('start_date=2023-11-01&end_date=2024-03-31'));
    await loadOutlook('furano', { lat: 43.34, lon: 142.36 }, '2026-12-07', d);
    // Only the saved-normals check repeats; the rest come from the cache.
    expect(fetchFn).toHaveBeenCalledTimes(8);
  });

  it('uses normals saved in the repo instead of fetching ten seasons', async () => {
    const saved = toNormalsFile('furano', 2026, computeNormals(tenSeasons, 2026)!, '2026-12-01T00:00:00Z');
    const calls: string[] = [];
    const f = (url: string) => {
      calls.push(url);
      if (url === './data/normals/furano.json') return ok(saved);
      return fetchFn(url);
    };
    const o = await loadOutlook('furano', { lat: 43.34, lon: 142.36 }, '2026-12-07', { ...deps(), fetchFn: f });
    expect(o.normals?.seasons).toBe(10);
    expect(calls.some((u) => u.includes('start_date=2016'))).toBe(false);
  });

  it('keeps the forecast when the history fails', async () => {
    const failing = vi.fn((url: string) =>
      url.includes('archive') ? Promise.resolve({ ok: false, status: 429 } as Response) : ok(forecast('2026-11-23', 2)),
    );
    const o = await loadOutlook('furano', { lat: 43.34, lon: 142.36 }, '2026-12-07', { ...deps(), fetchFn: failing });
    expect(o.normals).toBeNull();
    expect(o.days).toHaveLength(29);
  });

  it('fails when the forecast fails', async () => {
    const down = () => Promise.resolve({ ok: false, status: 500 } as Response);
    await expect(loadOutlook('furano', { lat: 1, lon: 1 }, '2026-12-07', { ...deps(), fetchFn: down })).rejects.toThrow('HTTP 500');
  });
});
