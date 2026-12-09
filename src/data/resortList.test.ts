import { CSV_COLUMNS, rowToResort, TRAIL_MAP_MIN_PX, validateRows } from './resortList';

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
    trail_map_image: '',
    trail_map_image_px: '',
    trail_map_pdf: '',
    trail_map_page: '',
    intro_en: '',
    intro_zh_tw: '',
    elevation_base_m: '',
    elevation_top_m: '',
    runs: '',
    lifts: '',
    longest_run_km: '',
    facts_source: '',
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

  it('maps the official trail map', () => {
    const r = rowToResort(row({
      official_url: 'https://www.kamui-skilinks.com/',
      trail_map_image: 'https://media.kamui-skilinks.com/map.webp',
      trail_map_image_px: '1200',
      trail_map_pdf: 'https://media.kamui-skilinks.com/map.pdf',
      trail_map_page: 'https://www.kamui-skilinks.com/courses/',
    }));
    expect(r.trailMap).toEqual({
      imageUrl: 'https://media.kamui-skilinks.com/map.webp',
      pdfUrl: 'https://media.kamui-skilinks.com/map.pdf',
      officialPage: 'https://www.kamui-skilinks.com/courses/',
    });
    expect(rowToResort(row({ trail_map_page: 'https://example.jp/courses/' })).trailMap).toEqual({
      officialPage: 'https://example.jp/courses/',
    });
    expect(rowToResort(row()).trailMap).toBeUndefined();
  });

  it('maps the intro and whichever stats are known, with their sources', () => {
    const r = rowToResort(row({
      intro_en: 'Three peaks and 37 courses.',
      intro_zh_tw: '橫跨三座山，共37條雪道。',
      elevation_top_m: '994',
      runs: '37',
      longest_run_km: '3.5',
      facts_source: 'https://rusutsu.com/trail-map/ https://rusutsu.com/x.jpg',
    }));
    expect(r.intro).toEqual({ en: 'Three peaks and 37 courses.', zhTW: '橫跨三座山，共37條雪道。' });
    expect(r.elevation).toEqual({ top: 994 });
    expect(r.stats).toEqual({ runs: 37, longestRunKm: 3.5 });
    expect(r.factsSource).toEqual(['https://rusutsu.com/trail-map/', 'https://rusutsu.com/x.jpg']);
    const bare = rowToResort(row());
    expect([bare.intro, bare.elevation, bare.stats, bare.factsSource]).toEqual([undefined, undefined, undefined, undefined]);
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

  it('requires https trail map links and a page for any map file', () => {
    const errors = validateRows(
      [
        row({ id: 'a', trail_map_image: 'http://x.jp/map.jpg', trail_map_image_px: '2000', trail_map_page: 'https://x.jp/' }),
        row({ id: 'b', name_ja: 'b', trail_map_pdf: 'https://x.jp/map.pdf' }),
      ],
      CSV_COLUMNS,
    );
    expect(errors.join('\n')).toMatch(/\(a\): trail_map_image must start with https/);
    expect(errors.join('\n')).toMatch(/\(b\): trail_map_page is required when trail_map_image or trail_map_pdf is set/);
  });

  describe('trail map image size', () => {
    const map = (over: Record<string, string>) =>
      validateRows([row({ trail_map_image: 'https://x.jp/map.jpg', trail_map_page: 'https://x.jp/', ...over })], CSV_COLUMNS);

    it('requires the long side of every image, as a whole number', () => {
      expect(map({})).toEqual([expect.stringMatching(/trail_map_image_px must be the image's long side/)]);
      expect(map({ trail_map_image_px: '1200.5' })).toHaveLength(1);
      expect(map({ trail_map_image_px: '480' })).toEqual([]);
    });

    it('rejects a size with no image', () => {
      expect(validateRows([row({ trail_map_image_px: '1600' })], CSV_COLUMNS)).toEqual([
        expect.stringMatching(/trail_map_image_px is set but trail_map_image is empty/),
      ]);
    });

    it('rejects a blurry image when the resort has a PDF, so the page offers the PDF', () => {
      const pdf = 'https://x.jp/map.pdf';
      expect(map({ trail_map_image_px: '480', trail_map_pdf: pdf })).toEqual([
        expect.stringMatching(/\(furano\): trail_map_image is blurry \(480 px, under 1200\)/),
      ]);
      expect(map({ trail_map_image_px: String(TRAIL_MAP_MIN_PX - 1), trail_map_pdf: pdf })).toHaveLength(1);
      expect(map({ trail_map_image_px: String(TRAIL_MAP_MIN_PX), trail_map_pdf: pdf })).toEqual([]);
    });
  });

  it('checks intros come in both languages, stats are numbers, and facts have a source', () => {
    const errors = validateRows(
      [
        row({ id: 'a', intro_en: 'Only English.', facts_source: 'https://x.jp/' }),
        row({ id: 'b', name_ja: 'b', runs: 'many', lifts: '2.5', facts_source: 'https://x.jp/' }),
        row({ id: 'c', name_ja: 'c', elevation_base_m: '900', elevation_top_m: '400', facts_source: 'https://x.jp/' }),
        row({ id: 'd', name_ja: 'd', runs: '5' }),
      ],
      CSV_COLUMNS,
    ).join('\n');
    expect(errors).toMatch(/\(a\): intro_en and intro_zh_tw must both be set or both empty/);
    expect(errors).toMatch(/\(b\): runs must be a whole number/);
    expect(errors).toMatch(/\(b\): lifts must be a whole number/);
    expect(errors).toMatch(/\(c\): elevation_top_m must be above elevation_base_m/);
    expect(errors).toMatch(/\(d\): facts_source is required when an intro or stats are set/);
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
