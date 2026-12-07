import { CSV_COLUMNS, rowToResort, validateRows } from './resortList';

function row(over: Partial<Record<string, string>> = {}): Record<string, string> {
  const base: Record<string, string> = {
    id: 'furano',
    name_ja: '富良野スキー場',
    name_en: 'Furano Ski Area',
    name_zh_tw: '',
    prefecture: 'Hokkaido',
    region: 'hokkaido',
    municipality_en: 'Furano City',
    municipality_ja: '富良野市',
    lat: '43.33',
    lon: '142.35',
    season_2026_27: 'planned',
    season_note: 'Saturday 28th November 2026 until Monday 5th May 2027',
    listed_on: 'snowjapan-hokkaido',
    navitime_url: '',
    snowjapan_url: 'https://www.snowjapan.com/ski-areas-in-japan/hokkaido/furano-city/furano',
    official_url: '',
    notes: '',
    checked_at: '2026-12-07',
  };
  return { ...base, ...over } as Record<string, string>;
}

describe('rowToResort', () => {
  it('maps a CSV row to a Resort', () => {
    expect(rowToResort(row())).toEqual({
      id: 'furano',
      name: { ja: '富良野スキー場', en: 'Furano Ski Area' },
      region: 'hokkaido',
      prefecture: 'Hokkaido',
      municipality: { en: 'Furano City', ja: '富良野市' },
      location: { lat: 43.33, lon: 142.35 },
      availability: 'planned',
      season: { plannedOpen: '2026-11-28', plannedClose: '2027-05-05', approximate: false },
      seasonNote: 'Saturday 28th November 2026 until Monday 5th May 2027',
      listedOn: ['snowjapan-hokkaido'],
      links: { snowjapan: 'https://www.snowjapan.com/ski-areas-in-japan/hokkaido/furano-city/furano' },
      checkedAt: '2026-12-07',
    });
  });

  it('includes optional fields only when present', () => {
    const r = rowToResort(
      row({
        name_zh_tw: '富良野滑雪場',
        listed_on: 'navitime|snowjapan-hokkaido',
        navitime_url: 'https://japantravel.navitime.com/x',
        official_url: 'https://example.jp',
        notes: 'check dates',
      }),
    );
    expect(r.name.zhTW).toBe('富良野滑雪場');
    expect(r.listedOn).toEqual(['navitime', 'snowjapan-hokkaido']);
    expect(r.links).toEqual({
      navitime: 'https://japantravel.navitime.com/x',
      snowjapan: 'https://www.snowjapan.com/ski-areas-in-japan/hokkaido/furano-city/furano',
      official: 'https://example.jp',
    });
    expect(r.notes).toBe('check dates');
  });

  it('has no season dates when the resort is not operating', () => {
    const r = rowToResort(row({ season_2026_27: 'not_operating', season_note: 'Late December 2026 until March 2027' }));
    expect(r.season).toBeNull();
  });
});

describe('validateRows', () => {
  it('accepts valid rows', () => {
    expect(validateRows([row(), row({ id: 'biei', name_ja: '美瑛スキー場' })], CSV_COLUMNS)).toEqual([]);
  });

  it('rejects a wrong header', () => {
    expect(validateRows([], ['id', 'name'])[0]).toMatch(/header/);
  });

  it('reports each problem with its line number and id', () => {
    const errors = validateRows(
      [
        row(),
        row({ name_ja: '別', id: 'furano' }),
        row({ id: 'Bad Id', name_ja: 'x2' }),
        row({ id: 'a', name_ja: 'x3', region: 'mars' }),
        row({ id: 'b', name_ja: 'x4', lat: '10', lon: '10' }),
        row({ id: 'c', name_ja: 'x5', season_2026_27: 'maybe' }),
        row({ id: 'd', name_ja: 'x6', listed_on: 'navitime' }),
        row({ id: 'e', name_ja: 'x7', checked_at: '7 Dec' }),
        row({ id: 'f', name_ja: 'x8', official_url: 'http://insecure' }),
        row({ id: 'g', name_ja: '', name_en: '' }),
        row({ id: 'h', name_ja: '富良野スキー場' }),
      ],
      CSV_COLUMNS,
    );
    const expected = [
      /line 3 \(furano\): duplicate id/,
      /line 4 \(Bad Id\): id must be/,
      /line 5 \(a\): unknown region/,
      /line 6 \(b\): lat\/lon outside Japan/,
      /line 7 \(c\): season_2026_27 must be/,
      /line 8 \(d\): listed on navitime but navitime_url is empty/,
      /line 9 \(e\): checked_at must be/,
      /line 10 \(f\): official_url must start with https/,
      /line 11 \(g\): name_ja is empty/,
      /line 11 \(g\): name_en is empty/,
      /line 12 \(h\): duplicate name_ja \+ municipality_ja/,
    ];
    for (const re of expected) expect(errors.some((e) => re.test(e)), re.source).toBe(true);
  });

  it('flags a season that closes on or before it opens', () => {
    const errors = validateRows([row({ season_note: 'Late March 2027 until early March 2027' })], CSV_COLUMNS);
    expect(errors).toEqual([expect.stringMatching(/line 2 \(furano\): season closes \(2027-03-05\) on or before it opens \(2027-03-25\)/)]);
  });

  it('flags a planned resort whose season text cannot be parsed', () => {
    const errors = validateRows([row({ season_note: 'Sometime soon' })], CSV_COLUMNS);
    expect(errors).toEqual([expect.stringMatching(/line 2 \(furano\): planned season has no parseable dates/)]);
  });
});
