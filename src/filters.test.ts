import { DEFAULT_FILTERS, filterViews, filtersToQuery, queryToFilters, sortViews, townOptions, type ResortView } from './filters';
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
    const f = { q: 'niseko', regions: ['hokkaido' as const], prefectures: ['Hokkaido'], towns: ['Asahikawa City', 'Otaru City'], statuses: ['open' as const, 'no_snow' as const], sort: 'snow' as const, view: 'map' as const };
    expect(queryToFilters(filtersToQuery(f))).toEqual(f);
  });

  it('omits defaults from the query string', () => {
    expect(filtersToQuery(DEFAULT_FILTERS)).toBe('');
  });

  it('drops unknown values', () => {
    expect(queryToFilters('status=open,flying&region=mars&sort=random&view=3d')).toEqual({ ...DEFAULT_FILTERS, statuses: ['open'] });
  });
});
