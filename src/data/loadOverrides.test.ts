import { loadOverrides } from './loadOverrides';

const override = { resortId: 'furano', status: 'open', sourceUrl: 'https://x.jp', updatedAt: '2026-12-01' };

describe('loadOverrides', () => {
  it('indexes overrides by resort id', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify([override])));
    await expect(loadOverrides(fetchFn)).resolves.toEqual({ furano: override });
    expect(fetchFn).toHaveBeenCalledWith('./data/status-overrides.json');
  });

  it('treats a missing or broken file as no overrides', async () => {
    await expect(loadOverrides(async () => new Response('', { status: 404 }))).resolves.toEqual({});
    await expect(loadOverrides(async () => new Response('{oops'))).resolves.toEqual({});
    await expect(loadOverrides(async () => { throw new Error('offline'); })).resolves.toEqual({});
  });
});

describe('loadOverrides: malformed entries', () => {
  it('drops entries that would fail validate-data instead of trusting them', async () => {
    const bad = [
      { ...override, resortId: 'a', status: 'maybe' },
      { ...override, resortId: 'b', sourceUrl: 'http://x.jp' },
      { ...override, resortId: 'c', updatedAt: 'yesterday' },
      { status: 'open' },
      'furano',
    ];
    const fetchFn = vi.fn(async () => new Response(JSON.stringify([...bad, override])));
    await expect(loadOverrides(fetchFn)).resolves.toEqual({ furano: override });
  });

  it('treats a file that is not a list as no overrides', async () => {
    await expect(loadOverrides(async () => new Response(JSON.stringify({ furano: override })))).resolves.toEqual({});
  });
});
