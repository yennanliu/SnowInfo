import { detectLang, displayName, formatDateFor, formatUpdated, placeName, t } from './i18n';
import { makeResort } from './test/fixtures';

describe('i18n', () => {
  it('translates keys in both languages', () => {
    expect(t('en', 'status.open')).toBe('Open');
    expect(t('zh-TW', 'status.open')).toBe('營業中');
  });

  it('names Chugoku so it is not read as China in zh-TW', () => {
    expect(t('zh-TW', 'region.chugoku')).toBe('中國地方');
    expect(t('zh-TW', 'filters.prefecture')).toBe('都道府縣');
  });

  it('fills in variables', () => {
    expect(t('en', 'list.count', { n: 3 })).toBe('3 resorts');
    expect(t('zh-TW', 'list.count', { n: 3 })).toBe('共 3 個雪場');
  });

  it('picks zh-TW for Chinese browsers and English otherwise', () => {
    expect(detectLang(null, ['zh-TW', 'en'])).toBe('zh-TW');
    expect(detectLang(null, ['zh-HK'])).toBe('zh-TW');
    expect(detectLang(null, ['ja', 'en'])).toBe('en');
    expect(detectLang('en', ['zh-TW'])).toBe('en');
    expect(detectLang('bogus', ['en'])).toBe('en');
  });

  it('shows the resort name for the language, with a secondary name', () => {
    const r = makeResort({ name: { ja: '富良野スキー場', en: 'Furano Ski Area', zhTW: '富良野滑雪場' } });
    expect(displayName(r, 'en')).toEqual({ primary: 'Furano Ski Area', secondary: '富良野スキー場' });
    expect(displayName(r, 'zh-TW')).toEqual({ primary: '富良野滑雪場', secondary: 'Furano Ski Area' });
    const noZh = makeResort({ name: { ja: '富良野スキー場', en: 'Furano Ski Area' } });
    expect(displayName(noZh, 'zh-TW')).toEqual({ primary: '富良野スキー場', secondary: 'Furano Ski Area' });
  });

  it('formats dates per language', () => {
    expect(formatDateFor('en', '2026-12-05')).toBe('Dec 5');
    expect(formatDateFor('zh-TW', '2026-12-05')).toBe('12月5日');
  });

  it('names the place with a Chinese prefecture name in zh-TW for every prefecture', () => {
    const place = (prefecture: string, ja: string) =>
      placeName(makeResort({ prefecture, municipality: { en: 'x', ja } }), 'zh-TW');
    expect(place('Hokkaido', '富良野市')).toBe('北海道富良野市');
    expect(place('Nagano', '白馬村')).toBe('長野縣白馬村');
    expect(place('Niigata', '湯沢町')).toBe('新潟縣湯沢町');
    expect(place('Tokyo', '奥多摩町')).toBe('東京都奥多摩町');
    expect(place('Kyoto', '京都市')).toBe('京都府京都市');
    expect(place('Gunma', 'みなかみ町')).toBe('群馬縣みなかみ町');
    // Unknown names fall back to the town alone rather than mixing scripts.
    expect(place('Atlantis', '某町')).toBe('某町');
  });
});

describe('formatUpdated', () => {
  it('shows the time in Japan, labelled as such', () => {
    expect(formatUpdated('en', '2026-12-07T06:17:00Z')).toBe('Dec 7, 15:17 JST');
    expect(formatUpdated('zh-TW', '2026-12-07T06:17:00Z')).toMatch(/^12月7日.*15:17 日本時間$/);
  });
});
