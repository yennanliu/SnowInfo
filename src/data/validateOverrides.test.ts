import { validateOverrides } from './validateOverrides';

const ok = { resortId: 'furano', status: 'open', sourceUrl: 'https://www.furano.jp/news', updatedAt: '2026-12-01' };
const ids = new Set(['furano', 'biei']);

describe('validateOverrides', () => {
  it('accepts an empty list and valid entries', () => {
    expect(validateOverrides([], ids)).toEqual([]);
    expect(validateOverrides([ok, { ...ok, resortId: 'biei', note: { en: 'Delayed', zhTW: '延後' } }], ids)).toEqual([]);
  });

  it('requires an array', () => {
    expect(validateOverrides({}, ids)).toEqual(['status-overrides.json must be a JSON array']);
  });

  it('reports each problem with its index', () => {
    const errors = validateOverrides(
      [
        { ...ok, resortId: 'nowhere' },
        { ...ok, status: 'snowy' },
        { ...ok, resortId: 'biei', sourceUrl: 'http://x' },
        { ...ok, resortId: 'biei', updatedAt: 'yesterday' },
        { ...ok, note: { en: 'only english' } },
        'not an object',
      ],
      ids,
    );
    expect(errors).toEqual([
      '[0]: unknown resortId "nowhere"',
      '[1]: status must be one of open, ready_to_open, base_building, no_snow, season_ended, off_season',
      '[2]: sourceUrl must start with https://',
      '[3]: updatedAt must be YYYY-MM-DD',
      '[3]: duplicate resortId "biei"',
      '[4]: note needs both en and zhTW',
      '[4]: duplicate resortId "furano"',
      '[5]: must be an object',
    ]);
  });
});
