import { makeResort } from './test/fixtures';
import { searchKey, suggestResorts, typoAllowance, typoDistance } from './search';

const item = (id: string, en: string, ja: string, extra: Parameters<typeof makeResort>[0] = {}) => ({
  resort: makeResort({ id, name: { ja, en }, ...extra }),
});

const items = [
  item('kiroro', 'Kiroro Snow World', 'キロロスノーワールド'),
  item('niseko-village', 'Niseko Village', 'ニセコビレッジ'),
  item('annupuri', 'Niseko Annupuri', 'ニセコアンヌプリ'),
  item('hanazono', 'Hanazono', 'ハナゾノ', { municipality: { en: 'Kutchan Town', ja: '倶知安町' } }),
  item('grand-hirafu', 'Grand Hirafu', 'グラン・ヒラフ', { municipality: { en: 'Kutchan Town', ja: '倶知安町' } }),
  item('zao-onsen', 'Zao Onsen', '蔵王温泉', { name: { ja: '蔵王温泉', en: 'Zao Onsen', zhTW: '藏王溫泉' } }),
  item('hakuba47', 'Hakuba47', 'Hakuba47', { name: { ja: 'Hakuba47', en: 'Hakuba47', zhTW: '白馬47' } }),
];

describe('suggestResorts', () => {
  it('ranks names that start with the query, then names that contain it', () => {
    expect(suggestResorts(items, 'nis').map((x) => x.resort.id)).toEqual(['niseko-village', 'annupuri']);
    expect(suggestResorts(items, 'village').map((x) => x.resort.id)).toEqual(['niseko-village']);
  });

  it('matches the town after names, in Japanese and folded kana', () => {
    expect(suggestResorts(items, 'kutchan').map((x) => x.resort.id)).toEqual(['hanazono', 'grand-hirafu']);
    expect(suggestResorts(items, 'にせこ').map((x) => x.resort.id)).toEqual(['niseko-village', 'annupuri']);
    expect(suggestResorts(items, 'ＫＩＲＯＲＯ').map((x) => x.resort.id)).toEqual(['kiroro']);
  });

  it('is empty for a blank query and stops at the limit', () => {
    expect(suggestResorts(items, '  ')).toEqual([]);
    expect(suggestResorts(items, 'o', 2)).toHaveLength(2);
  });
});

describe('searchKey', () => {
  it('folds romanisations of one sound to one spelling', () => {
    expect(searchKey('Zaou')).toBe(searchKey('Zaō'));
    expect(searchKey('Zaoh')).toBe(searchKey('Zao'));
    expect(searchKey('Ohnuma')).toBe(searchKey('Onuma'));
    expect(searchKey('Nambu')).toBe(searchKey('Nanbu'));
    expect(searchKey('Shiga Kogen')).toBe(searchKey('siga kougen'));
    expect(searchKey('Tsugaike')).toBe(searchKey('tugaike'));
    expect(searchKey('Fujimi')).toBe(searchKey('huzimi'));
  });

  it('ignores spaces, hyphens and dots inside names, but keeps fields apart', () => {
    expect(searchKey('Hakuba 47')).toBe('hakuba47');
    expect(searchKey('グラン・ヒラフ')).toBe(searchKey('グランヒラフ'));
    expect(searchKey('Sapporo\nTeine')).toContain('\n');
  });

  it('reads Simplified Chinese as the Japanese forms', () => {
    expect(searchKey('白马')).toBe(searchKey('白馬'));
    expect(searchKey('札幌国际滑雪场')).toBe(searchKey('札幌國際滑雪場'));
  });
});

describe('typo search', () => {
  it('counts the fewest typing mistakes to any part of the text', () => {
    expect(typoDistance('niseko', 'grandnisekovillage')).toBe(0);
    expect(typoDistance('nisekko', 'nisekovillage')).toBe(1);
    expect(typoDistance('nsieko', 'niseko')).toBe(1);
    expect(typoDistance('furno', 'furano')).toBe(1);
    expect(typoDistance('xyz', 'furano')).toBe(3);
  });

  it('allows mistakes only for longer Latin queries', () => {
    expect(typoAllowance('abc')).toBe(0);
    expect(typoAllowance('kiroo')).toBe(1);
    expect(typoAllowance('annupurii')).toBe(2);
    expect(typoAllowance('ニセコビレジ')).toBe(0);
  });

  it('suggests names a typo away after every exact match', () => {
    expect(suggestResorts(items, 'kirrro').map((x) => x.resort.id)).toEqual(['kiroro']);
    expect(suggestResorts(items, 'zaou').map((x) => x.resort.id)).toEqual(['zao-onsen']);
    expect(suggestResorts(items, 'hakuba 47').map((x) => x.resort.id)).toEqual(['hakuba47']);
    expect(suggestResorts(items, '白马').map((x) => x.resort.id)).toEqual(['hakuba47']);
    expect(suggestResorts(items, 'qqqq')).toEqual([]);
  });
});
