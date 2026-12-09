import { makeResort } from './test/fixtures';
import { suggestResorts } from './search';

const item = (id: string, en: string, ja: string, extra: Parameters<typeof makeResort>[0] = {}) => ({
  resort: makeResort({ id, name: { ja, en }, ...extra }),
});

const items = [
  item('kiroro', 'Kiroro Snow World', 'キロロスノーワールド'),
  item('niseko-village', 'Niseko Village', 'ニセコビレッジ'),
  item('annupuri', 'Niseko Annupuri', 'ニセコアンヌプリ'),
  item('hanazono', 'Hanazono', 'ハナゾノ', { municipality: { en: 'Kutchan Town', ja: '倶知安町' } }),
  item('grand-hirafu', 'Grand Hirafu', 'グラン・ヒラフ', { municipality: { en: 'Kutchan Town', ja: '倶知安町' } }),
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
