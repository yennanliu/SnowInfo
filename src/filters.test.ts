import { activeTokens, DEFAULT_FILTERS, filterViews, filtersToQuery, FRESH_SNOW_CM, profileCounts, queryToFilters, sortViews, statusCounts, townOptions, type ResortView } from './filters';
import { makeResort } from './test/fixtures';

const view = (id: string, over: Partial<ResortView> & { en?: string; zh?: string } = {}): ResortView => ({
  resort: makeResort({
    id,
    name: { ja: `${id}スキー場`, en: over.en ?? `${id} Ski Area`, ...(over.zh ? { zhTW: over.zh } : {}) },
    season: { plannedOpen: '2026-12-15', plannedClose: '2027-03-31', approximate: false },
  }),
  status: { status: 'open', source: 'estimated' },
  conditions: null,
  ...over,
});

describe('filterViews', () => {
  const views = [
    view('niseko', { en: 'Niseko Grand Hirafu', zh: '二世古比羅夫' }),
    view('furano', { status: { status: 'no_snow', source: 'estimated' } }),
    view('zao', {
      resort: makeResort({ id: 'zao', region: 'tohoku', prefecture: 'Yamagata', municipality: { en: 'Yamagata City', ja: '山形市' } }),
    }),
  ];

  it('returns everything with default filters', () => {
    expect(filterViews(views, DEFAULT_FILTERS)).toHaveLength(3);
  });

  it('searches English, Japanese and Chinese names and town, ignoring case', () => {
    expect(filterViews(views, { ...DEFAULT_FILTERS, q: 'hirafu' }).map((v) => v.resort.id)).toEqual(['niseko']);
    expect(filterViews(views, { ...DEFAULT_FILTERS, q: 'furanoスキー' }).map((v) => v.resort.id)).toEqual(['furano']);
    expect(filterViews(views, { ...DEFAULT_FILTERS, q: '二世古' }).map((v) => v.resort.id)).toEqual(['niseko']);
    expect(filterViews(views, { ...DEFAULT_FILTERS, q: 'furano city' })).toHaveLength(2);
  });

  it('matches across Traditional Chinese and Japanese kanji, kana and accents', () => {
    const jozankei = view('jozankei', {
      resort: makeResort({
        id: 'jozankei',
        name: { ja: '定山渓三笠スキー場', en: 'Jōzankei Mikasa Ski Area' },
        municipality: { en: 'Sapporo City', ja: '札幌市' },
      }),
    });
    const kamui = view('kamui', {
      resort: makeResort({ id: 'kamui', name: { ja: 'カムイスキーリンクス', en: 'Kamui Ski Links', zhTW: '神居滑雪場' } }),
    });
    const ids = (q: string) => filterViews([jozankei, kamui], { ...DEFAULT_FILTERS, q }).map((v) => v.resort.id);
    expect(ids('定山溪')).toEqual(['jozankei']); // Traditional 溪 vs Japanese 渓
    expect(ids('jozankei')).toEqual(['jozankei']); // no macron
    expect(ids('かむい')).toEqual(['kamui']); // hiragana vs katakana
    expect(ids('神居')).toEqual(['kamui']);
    expect(ids('ＫＡＭＵＩ')).toEqual(['kamui']); // full-width
  });

  it('matches region and prefecture names in all three languages', () => {
    const ids = (q: string) => filterViews(views, { ...DEFAULT_FILTERS, q }).map((v) => v.resort.id);
    expect(ids('山形縣')).toEqual(['zao']);
    expect(ids('東北')).toEqual(['zao']);
    expect(ids('tohoku')).toEqual(['zao']);
    expect(ids('北海道')).toEqual(['niseko', 'furano']);
  });

  it('filters by city or town', () => {
    const towns = [
      view('kamui', { resort: makeResort({ id: 'kamui', municipality: { en: 'Asahikawa City', ja: '旭川市' } }) }),
      view('santa', { resort: makeResort({ id: 'santa', municipality: { en: 'Asahikawa City', ja: '旭川市' } }) }),
      view('teine', { resort: makeResort({ id: 'teine', municipality: { en: 'Sapporo City', ja: '札幌市' } }) }),
      view('tenguyama', { resort: makeResort({ id: 'tenguyama', municipality: { en: 'Otaru City', ja: '小樽市' } }) }),
    ];
    const ids = (t: string[]) => filterViews(towns, { ...DEFAULT_FILTERS, towns: t }).map((v) => v.resort.id);
    expect(ids(['Asahikawa City'])).toEqual(['kamui', 'santa']);
    expect(ids(['Sapporo City', 'Otaru City'])).toEqual(['teine', 'tenguyama']);
  });

  it('offers towns with resort counts, most resorts first, within the chosen region and prefecture', () => {
    const towns = [
      view('kamui', { resort: makeResort({ id: 'kamui', municipality: { en: 'Asahikawa City', ja: '旭川市' } }) }),
      view('santa', { resort: makeResort({ id: 'santa', municipality: { en: 'Asahikawa City', ja: '旭川市' } }) }),
      view('teine', { resort: makeResort({ id: 'teine', municipality: { en: 'Sapporo City', ja: '札幌市' } }) }),
      view('zao', { resort: makeResort({ id: 'zao', region: 'tohoku', prefecture: 'Yamagata', municipality: { en: 'Yamagata City', ja: '山形市' } }) }),
    ];
    expect(townOptions(towns, DEFAULT_FILTERS, 'zh-TW')).toEqual([
      { value: 'Asahikawa City', label: '旭川市', count: 2 },
      // Ties in Traditional Chinese order (by stroke count): 山 before 札.
      { value: 'Yamagata City', label: '山形市', count: 1 },
      { value: 'Sapporo City', label: '札幌市', count: 1 },
    ]);
    expect(townOptions(towns, { ...DEFAULT_FILTERS, regions: ['tohoku'] }, 'en')).toEqual([
      { value: 'Yamagata City', label: 'Yamagata City', count: 1 },
    ]);
  });

  it('filters by region, prefecture and status', () => {
    expect(filterViews(views, { ...DEFAULT_FILTERS, regions: ['tohoku'] }).map((v) => v.resort.id)).toEqual(['zao']);
    expect(filterViews(views, { ...DEFAULT_FILTERS, prefectures: ['Hokkaido'] })).toHaveLength(2);
    expect(filterViews(views, { ...DEFAULT_FILTERS, statuses: ['no_snow'] }).map((v) => v.resort.id)).toEqual(['furano']);
  });
});

describe('sortViews', () => {
  it('sorts by status, open first, then by name', () => {
    const v = [
      view('b', { status: { status: 'off_season', source: 'estimated' } }),
      view('c'),
      view('a'),
      view('d', { status: { status: 'base_building', source: 'estimated' } }),
    ];
    expect(sortViews(v, 'status', 'en').map((x) => x.resort.id)).toEqual(['a', 'c', 'd', 'b']);
  });

  it('sorts by snow depth, deepest first, unknown last', () => {
    const c = (n: number) => ({ snowDepthCm: n, snowfall7dCm: 0, forecast3dCm: 0, daily: [], tempC: 0, fetchedAt: '' });
    const v = [view('a', { conditions: c(10) }), view('b'), view('c', { conditions: c(80) })];
    expect(sortViews(v, 'snow', 'en').map((x) => x.resort.id)).toEqual(['c', 'a', 'b']);
  });

  it('sorts by opening date, unknown last', () => {
    const v = [
      view('a', { resort: makeResort({ id: 'a', season: null }) }),
      view('b', { resort: makeResort({ id: 'b', season: { plannedOpen: '2026-12-20', plannedClose: '2027-03-01', approximate: true } }) }),
      view('c', { resort: makeResort({ id: 'c', season: { plannedOpen: '2026-11-28', plannedClose: '2027-05-05', approximate: false } }) }),
    ];
    expect(sortViews(v, 'opening', 'en').map((x) => x.resort.id)).toEqual(['c', 'b', 'a']);
  });

  it('sorts by the displayed name in the current language', () => {
    const v = [view('a', { en: 'Zao', zh: '藏王' }), view('b', { en: 'Asahi', zh: '旭' })];
    expect(sortViews(v, 'name', 'en').map((x) => x.resort.id)).toEqual(['b', 'a']);
  });
});

describe('query string sync', () => {
  it('round-trips filters through a query string', () => {
    const f = { q: 'niseko', regions: ['hokkaido' as const], prefectures: ['Hokkaido'], towns: ['Asahikawa City', 'Otaru City'], statuses: ['open' as const, 'no_snow' as const], fresh: true, alerts: true, routes: true, levels: ['firstTimer' as const, 'carving' as const], features: ['night' as const], sort: 'snow' as const, view: 'map' as const };
    expect(queryToFilters(filtersToQuery(f))).toEqual(f);
  });

  it('omits defaults from the query string', () => {
    expect(filtersToQuery(DEFAULT_FILTERS)).toBe('');
  });

  it('drops unknown values', () => {
    expect(queryToFilters('status=open,flying&region=mars&sort=random&view=3d&level=pro&feat=spa')).toEqual({ ...DEFAULT_FILTERS, statuses: ['open'] });
  });
});

const cond = (snowfall7dCm: number) => ({ snowDepthCm: 50, snowfall7dCm, forecast3dCm: 0, daily: [], tempC: -3, fetchedAt: '' });

describe('fresh snow filter', () => {
  it(`keeps resorts with at least ${FRESH_SNOW_CM} cm in the last 7 days`, () => {
    const views = [view('a', { conditions: cond(FRESH_SNOW_CM) }), view('b', { conditions: cond(2) }), view('c')];
    expect(filterViews(views, { ...DEFAULT_FILTERS, fresh: true }).map((v) => v.resort.id)).toEqual(['a']);
    expect(filtersToQuery({ ...DEFAULT_FILTERS, fresh: true })).toBe('fresh=1');
    expect(queryToFilters('fresh=1').fresh).toBe(true);
  });
});

const blizzard = { kind: 'blizzard' as const, level: 'warning' as const, source: 'jma' as const, since: '', sourceUrl: 'https://www.jma.go.jp/' };

describe('route planner filter', () => {
  it('keeps resorts with a route planner, and is in the URL and the tokens', () => {
    const views = [view('a'), view('b'), view('c')];
    views[1] = { ...views[1]!, resort: { ...views[1]!.resort, hasRoutes: true } };
    expect(filterViews(views, { ...DEFAULT_FILTERS, routes: true }).map((v) => v.resort.id)).toEqual(['b']);
    expect(filtersToQuery({ ...DEFAULT_FILTERS, routes: true })).toBe('routes=1');
    expect(queryToFilters('routes=1').routes).toBe(true);
    expect(queryToFilters('').routes).toBe(false);
    const [token] = activeTokens({ ...DEFAULT_FILTERS, routes: true }, 'zh-TW', []);
    expect(token!.label).toBe('路線規劃');
    expect(token!.remove({ ...DEFAULT_FILTERS, routes: true }).routes).toBe(false);
  });
});

describe('alerts filter', () => {
  it('keeps only resorts with a warning or closure', () => {
    const views = [view('a', { alerts: [blizzard] }), view('b', { alerts: [] }), view('c')];
    expect(filterViews(views, { ...DEFAULT_FILTERS, alerts: true }).map((v) => v.resort.id)).toEqual(['a']);
    expect(filtersToQuery({ ...DEFAULT_FILTERS, alerts: true })).toBe('alerts=1');
    expect(activeTokens({ ...DEFAULT_FILTERS, alerts: true }, 'en', []).map((x) => x.label)).toEqual(['Weather warnings / closures']);
  });
});

describe('statusCounts', () => {
  it('counts each status among resorts matching the other filters', () => {
    const views = [
      view('a'),
      view('b', { status: { status: 'no_snow', source: 'estimated' } }),
      view('c', { resort: makeResort({ id: 'c', region: 'tohoku' }) }),
    ];
    const counts = statusCounts(views, { ...DEFAULT_FILTERS, regions: ['hokkaido'], statuses: ['no_snow'] });
    expect(counts.open).toBe(1);
    expect(counts.no_snow).toBe(1);
    expect(counts.off_season).toBe(0);
  });
});

describe('activeTokens', () => {
  it('lists each active filter as a removable token, in order', () => {
    const f = { ...DEFAULT_FILTERS, q: 'kamui', regions: ['hokkaido' as const], towns: ['Asahikawa City'], statuses: ['open' as const], fresh: true };
    const tokens = activeTokens(f, 'en', [{ value: 'Asahikawa City', label: 'Asahikawa City', count: 3 }]);
    expect(tokens.map((x) => x.label)).toEqual(['“kamui”', 'Hokkaido', 'Asahikawa City', 'Open', 'Fresh snow']);
    expect(tokens[2]?.remove(f)).toEqual({ ...f, towns: [] });
    expect(tokens[3]?.remove(f)).toEqual({ ...f, statuses: [] });
    expect(tokens[4]?.remove(f)).toEqual({ ...f, fresh: false });
  });

  it('shows prefecture and town names in Chinese for zh-TW', () => {
    const f = { ...DEFAULT_FILTERS, prefectures: ['Hokkaido'], towns: ['Asahikawa City'] };
    const tokens = activeTokens(f, 'zh-TW', [{ value: 'Asahikawa City', label: '旭川市', count: 3 }]);
    expect(tokens.map((x) => x.label)).toEqual(['北海道', '旭川市']);
  });
});

describe('level and feature filters', () => {
  const fit = (n: 0 | 1 | 2 | 3) => ({ firstTimer: n, snowplough: n, sTurns: n, carving: n, steeps: 3 - n as 0 | 1 | 2 | 3, expert: 0 as const });
  const withProfile = (id: string, profile?: NonNullable<ResortView['resort']['profile']>) =>
    view(id, { resort: makeResort({ id, ...(profile ? { profile } : {}) }) });
  const views = [
    withProfile('easy', { source: 'official', fit: fit(3), features: ['night', 'family'] }),
    withProfile('steep', { source: 'osm', fit: fit(1), features: ['powder'] }),
    withProfile('bare'),
  ];
  const ids = (f: Partial<typeof DEFAULT_FILTERS>) => filterViews(views, { ...DEFAULT_FILTERS, ...f }).map((v) => v.resort.id);

  it('keeps resorts that suit every chosen level and have every chosen feature', () => {
    expect(ids({})).toEqual(['easy', 'steep', 'bare']);
    expect(ids({ levels: ['firstTimer'] })).toEqual(['easy']);
    expect(ids({ levels: ['steeps'] })).toEqual(['steep']);
    expect(ids({ levels: ['firstTimer', 'steeps'] })).toEqual([]);
    expect(ids({ features: ['night', 'family'] })).toEqual(['easy']);
    expect(ids({ levels: ['steeps'], features: ['powder'] })).toEqual(['steep']);
  });

  it('counts the resorts each level or feature chip would leave, given the chosen ones', () => {
    const c = profileCounts(views, { ...DEFAULT_FILTERS, features: ['powder'] });
    expect(c.levels.steeps).toBe(1);
    expect(c.levels.firstTimer).toBe(0);
    expect(c.features.powder).toBe(1);
    expect(c.features.night).toBe(0); // none has both powder and night
    expect(c.unprofiled).toBe(1);
  });

  it('shows chosen levels and features as tokens', () => {
    const f = { ...DEFAULT_FILTERS, levels: ['carving' as const], features: ['night' as const] };
    const tokens = activeTokens(f, 'zh-TW', []);
    expect(tokens.map((x) => x.label)).toEqual(['適合刻滑', '夜間滑雪']);
    expect(tokens[0]?.remove(f)).toEqual({ ...f, levels: [] });
    expect(tokens[1]?.remove(f)).toEqual({ ...f, features: [] });
  });
});
