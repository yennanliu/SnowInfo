import {
  buildForecastUrl, CACHE_KEY, CACHE_TTL_MS, chunk, fetchConditions, fetchLevelConditions, loadConditions, parseLocation,
  type OpenMeteoLocation,
} from './weather';

function location(over: Partial<OpenMeteoLocation> = {}): OpenMeteoLocation {
  return {
    current: { time: '2026-12-07T09:30', temperature_2m: -4.2 },
    hourly: {
      time: ['2026-12-07T08:00', '2026-12-07T09:00', '2026-12-07T10:00'],
      snow_depth: [0.4, 0.42, 0.5],
    },
    daily: {
      time: [
        '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06',
        '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10',
      ],
      snowfall_sum: [0.42, 1.68, 0.49, 15.47, 3.57, 2.8, 0, 9, 4.06, null, 12.5],
    },
    ...over,
  };
}

const NOW = new Date('2026-12-07T00:30:00Z');

describe('chunk', () => {
  it('splits a list into chunks of at most n', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 2)).toEqual([]);
  });
});

describe('buildForecastUrl', () => {
  it('asks Open-Meteo for snow depth, 7 past and 3 forecast days of snowfall, and the current temperature', () => {
    const url = new URL(buildForecastUrl([{ lat: 43.33, lon: 142.35 }, { lat: 42.86, lon: 140.69 }]));
    expect(url.origin + url.pathname).toBe('https://api.open-meteo.com/v1/forecast');
    expect(url.searchParams.get('latitude')).toBe('43.33,42.86');
    expect(url.searchParams.get('longitude')).toBe('142.35,140.69');
    expect(url.searchParams.get('hourly')).toBe('snow_depth');
    expect(url.searchParams.get('daily')).toBe('snowfall_sum');
    expect(url.searchParams.get('current')).toBe('temperature_2m');
    expect(url.searchParams.get('past_days')).toBe('7');
    expect(url.searchParams.get('forecast_days')).toBe('4');
    expect(url.searchParams.get('timezone')).toBe('Asia/Tokyo');
  });
});

describe('parseLocation', () => {
  it('takes the latest snow depth at or before now, in cm', () => {
    expect(parseLocation(location(), NOW).snowDepthCm).toBe(42);
  });

  it('sums snowfall over the 7 full days before today, rounded to 0.1 cm', () => {
    expect(parseLocation(location(), NOW).snowfall7dCm).toBe(24.4);
  });

  it('keeps daily snowfall, marking today and the forecast days', () => {
    const { daily } = parseLocation(location(), NOW);
    expect(daily).toHaveLength(11);
    expect(daily[0]).toEqual({ date: '2026-11-30', cm: 0.4, kind: 'past' });
    expect(daily[7]).toEqual({ date: '2026-12-07', cm: 9, kind: 'today' });
    expect(daily[9]).toEqual({ date: '2026-12-09', cm: 0, kind: 'forecast' });
    expect(daily[10]).toEqual({ date: '2026-12-10', cm: 12.5, kind: 'forecast' });
  });

  it('sums the forecast snowfall for the days after today', () => {
    expect(parseLocation(location(), NOW).forecast3dCm).toBe(16.6);
  });

  it('keeps the current temperature and the fetch time', () => {
    const c = parseLocation(location(), NOW);
    expect(c.tempC).toBe(-4.2);
    expect(c.fetchedAt).toBe(NOW.toISOString());
  });

  it('skips missing values', () => {
    const c = parseLocation(
      location({ hourly: { time: ['2026-12-07T08:00', '2026-12-07T09:00'], snow_depth: [0.3, null] } }),
      NOW,
    );
    expect(c.snowDepthCm).toBe(30);
  });
});

describe('fetchConditions', () => {
  const resorts = Array.from({ length: 150 }, (_, i) => ({
    id: `r${i}`,
    location: { lat: 43 + i / 1000, lon: 142 },
  }));

  function memoryStorage() {
    const data = new Map<string, string>();
    return {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      data,
    };
  }

  function okFetch() {
    return vi.fn(async (url: string) => {
      const n = new URL(url).searchParams.get('latitude')!.split(',').length;
      const body = n === 1 ? location() : Array.from({ length: n }, () => location());
      return new Response(JSON.stringify(body));
    });
  }

  it('fetches in chunks of 100 and maps results back to resort ids', async () => {
    const fetchFn = okFetch();
    const result = await fetchConditions(resorts, { fetchFn, storage: null, now: () => NOW });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(Object.keys(result)).toHaveLength(150);
    expect(result.r149?.snowDepthCm).toBe(42);
  });

  it('handles a single-location response (an object, not an array)', async () => {
    const result = await fetchConditions(resorts.slice(0, 1), { fetchFn: okFetch(), storage: null, now: () => NOW });
    expect(result.r0?.snowDepthCm).toBe(42);
  });

  it('serves from cache for an hour, then refetches', async () => {
    const storage = memoryStorage();
    const fetchFn = okFetch();
    let now = NOW;
    const deps = { fetchFn, storage, now: () => now };
    await fetchConditions(resorts, deps);
    expect(storage.data.has(CACHE_KEY)).toBe(true);
    await fetchConditions(resorts, deps);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    now = new Date(NOW.getTime() + CACHE_TTL_MS + 1);
    await fetchConditions(resorts, deps);
    expect(fetchFn).toHaveBeenCalledTimes(4);
  });

  it('ignores a cache built for a different set of resorts', async () => {
    const storage = memoryStorage();
    const fetchFn = okFetch();
    await fetchConditions(resorts, { fetchFn, storage, now: () => NOW });
    await fetchConditions(resorts.slice(0, 10), { fetchFn, storage, now: () => NOW });
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it('ignores a corrupt cache entry', async () => {
    const storage = memoryStorage();
    storage.setItem(CACHE_KEY, '{not json');
    const fetchFn = okFetch();
    await fetchConditions(resorts.slice(0, 1), { fetchFn, storage, now: () => NOW });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('throws when Open-Meteo fails', async () => {
    const fetchFn = vi.fn(async () => new Response('{"error":true,"reason":"limit"}', { status: 429 }));
    await expect(fetchConditions(resorts, { fetchFn, storage: null, now: () => NOW })).rejects.toThrow(/429/);
  });
});

describe('loadConditions', () => {
  const resorts = [{ id: 'a', location: { lat: 43, lon: 142 } }, { id: 'b', location: { lat: 43.1, lon: 142 } }];
  const snapshot = (fetchedAt: string) => ({
    fetchedAt,
    source: 'open-meteo',
    conditions: { a: parseLocation(location(), NOW), b: parseLocation(location(), NOW) },
  });
  const fetchWith = (snap: unknown) =>
    vi.fn(async (url: string) => {
      if (url === './data/conditions.json') {
        return snap === null ? new Response('missing', { status: 404 }) : new Response(JSON.stringify(snap));
      }
      return new Response(JSON.stringify([location(), location()]));
    });
  const openMeteoCalls = (f: ReturnType<typeof fetchWith>) =>
    f.mock.calls.filter(([u]) => u.startsWith('https://api.open-meteo.com/')).length;

  it('uses the saved snapshot when it is fresh and covers every resort', async () => {
    const fetchFn = fetchWith(snapshot('2026-12-06T23:00:00Z'));
    const result = await loadConditions(resorts, { fetchFn, storage: null, now: () => NOW });
    expect(Object.keys(result)).toEqual(['a', 'b']);
    expect(openMeteoCalls(fetchFn)).toBe(0);
  });

  it('fetches live when the snapshot is old, missing or broken', async () => {
    for (const snap of [snapshot('2026-12-06T12:00:00Z'), null, { nonsense: true }]) {
      const fetchFn = fetchWith(snap);
      const result = await loadConditions(resorts, { fetchFn, storage: null, now: () => NOW });
      expect(Object.keys(result)).toEqual(['a', 'b']);
      expect(openMeteoCalls(fetchFn)).toBe(1);
    }
  });
});

describe('weather at the base and summit', () => {
  it('passes each point’s height to Open-Meteo', () => {
    const url = new URL(buildForecastUrl([{ lat: 43.1, lon: 141.1, elevation: 350 }, { lat: 43.2, lon: 141.2, elevation: 990 }]));
    expect(url.searchParams.get('elevation')).toBe('350,990');
    expect(new URL(buildForecastUrl([{ lat: 1, lon: 2 }])).searchParams.has('elevation')).toBe(false);
  });

  it('fetches the base points and the summit points, one request each', async () => {
    const urls: string[] = [];
    const fetchFn = vi.fn(async (u: string) => {
      urls.push(u);
      const summit = new URL(u).searchParams.get('elevation') === '990';
      return new Response(JSON.stringify([location({ current: { time: '2026-12-07T09:30', temperature_2m: summit ? -11 : -3 } })]));
    });
    const levels = { base: { lat: 43.1, lon: 141.1, m: 350 }, summit: { lat: 43.07, lon: 141.19, m: 990 } };
    const out = await fetchLevelConditions([{ id: 'teine', levels }], { fetchFn, storage: null, now: () => NOW });
    expect(urls).toHaveLength(2);
    expect(out.teine).toEqual({
      base: { elevationM: 350, snowDepthCm: 42, snowfall7dCm: 24.4, forecast3dCm: 16.6, tempC: -3 },
      summit: { elevationM: 990, snowDepthCm: 42, snowfall7dCm: 24.4, forecast3dCm: 16.6, tempC: -11 },
    });
    expect(await fetchLevelConditions([], { fetchFn, storage: null, now: () => NOW })).toEqual({});
  });
});

describe('weather requests: shape checks and parallel chunks', () => {
  const resorts = Array.from({ length: 150 }, (_, i) => ({ id: `r${i}`, location: { lat: 43 + i / 1000, lon: 142 } }));
  const countOf = (url: string) => new URL(url).searchParams.get('latitude')!.split(',').length;

  /** A fetch that answers after a short delay and records how many requests were open at once. */
  function slowFetch() {
    const stats = { inFlight: 0, peak: 0 };
    const fetchFn = vi.fn(async (url: string) => {
      stats.inFlight++;
      stats.peak = Math.max(stats.peak, stats.inFlight);
      await new Promise((r) => setTimeout(r, 5));
      stats.inFlight--;
      return new Response(JSON.stringify(Array.from({ length: countOf(url) }, () => location())));
    });
    return { fetchFn, stats };
  }

  it('sends the chunk requests at the same time, not one after another', async () => {
    const { fetchFn, stats } = slowFetch();
    const result = await fetchConditions(resorts, { fetchFn, storage: null, now: () => NOW });
    expect(stats.peak).toBe(2);
    expect(Object.keys(result)).toHaveLength(150);
  });

  it('asks for the base and the summit points at the same time', async () => {
    const { fetchFn, stats } = slowFetch();
    const levels = { base: { lat: 43.1, lon: 141.1, m: 350 }, summit: { lat: 43.07, lon: 141.19, m: 990 } };
    await fetchLevelConditions([{ id: 'teine', levels }], { fetchFn, storage: null, now: () => NOW });
    expect(stats.peak).toBe(2);
  });

  it('throws when Open-Meteo answers with an unexpected shape', async () => {
    for (const body of [{ error: true }, [{ current: { time: 1 } }, location()], [location(), { hourly: null }]]) {
      const fetchFn = vi.fn(async () => new Response(JSON.stringify(body)));
      await expect(fetchConditions(resorts.slice(0, 2), { fetchFn, storage: null, now: () => NOW })).rejects.toThrow(/unexpected/i);
    }
  });

  it('throws when Open-Meteo returns fewer places than asked for', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify([location()])));
    await expect(fetchConditions(resorts.slice(0, 2), { fetchFn, storage: null, now: () => NOW })).rejects.toThrow(/1 of 2/);
  });

  it('refetches when the cached data is not valid conditions', async () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    storage.setItem(CACHE_KEY, JSON.stringify({ savedAt: NOW.getTime(), ids: 'r0', data: { r0: { snowDepthCm: 'deep' } } }));
    const { fetchFn } = slowFetch();
    const result = await fetchConditions(resorts.slice(0, 1), { fetchFn, storage, now: () => NOW });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(result.r0?.snowDepthCm).toBe(42);
  });
});

describe('loadConditions: checking the saved snapshot', () => {
  const resorts = [{ id: 'a', location: { lat: 43, lon: 142 } }, { id: 'b', location: { lat: 43.1, lon: 142 } }];
  const good = parseLocation(location(), NOW);
  const snapshotWith = (b: unknown) => ({ fetchedAt: '2026-12-06T23:00:00Z', source: 'open-meteo', conditions: { a: good, b } });
  const fetchWith = (snap: unknown) =>
    vi.fn(async (url: string) =>
      new Response(url === './data/conditions.json' ? JSON.stringify(snap) : JSON.stringify([location(), location()])),
    );
  const liveCalls = (f: ReturnType<typeof fetchWith>) => f.mock.calls.filter(([u]) => u.startsWith('https://')).length;

  it('fetches live when a resort’s saved conditions are malformed', async () => {
    for (const bad of [null, 'x', { ...good, snowDepthCm: '42' }, { ...good, daily: 'none' }, { ...good, daily: [{ date: 1 }] }]) {
      const fetchFn = fetchWith(snapshotWith(bad));
      await loadConditions(resorts, { fetchFn, storage: null, now: () => NOW });
      expect(liveCalls(fetchFn)).toBe(1);
    }
  });

  it('reads a missing temperature (saved as null, since JSON has no NaN) as NaN', async () => {
    const fetchFn = fetchWith(JSON.parse(JSON.stringify(snapshotWith({ ...good, tempC: Number.NaN }))));
    const result = await loadConditions(resorts, { fetchFn, storage: null, now: () => NOW });
    expect(liveCalls(fetchFn)).toBe(0);
    expect(result.b?.tempC).toBeNaN();
    expect(result.a?.tempC).toBe(-4.2);
  });
});
