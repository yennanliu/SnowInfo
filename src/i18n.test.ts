import { detectLang, displayName, formatDateFor, t } from './i18n';
import { makeResort } from './test/fixtures';

describe('i18n', () => {
  it('translates keys in both languages', () => {
    expect(t('en', 'status.open')).toBe('Open');
    expect(t('zh-TW', 'status.open')).toBe('營業中');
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
});
