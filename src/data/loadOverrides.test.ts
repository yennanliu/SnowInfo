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
