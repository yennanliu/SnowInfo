import { chooseBasemaps, FREE_TILES, googleCopyright, sessionRequest } from './basemaps';

const okSession = (session: string) =>
  new Response(JSON.stringify({ session, expiry: '1999999999', tileWidth: 512, tileHeight: 512, imageFormat: 'png' }));

describe('chooseBasemaps', () => {
  it('uses free tiles when no Google Maps key is configured, without calling Google', async () => {
    const fetchFn = vi.fn();
    const maps = await chooseBasemaps({ key: '', lang: 'en', terrain: true, fetchFn });
    expect(maps.standard).toEqual(FREE_TILES.standard);
    expect(maps.terrain).toEqual(FREE_TILES.terrain);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('uses Google road and terrain tiles when a key is configured', async () => {
    const fetchFn = vi.fn(async (_url: string, init?: RequestInit) =>
      okSession(JSON.parse(String(init?.body)).mapType === 'terrain' ? 'T1' : 'R1'));
    const maps = await chooseBasemaps({ key: 'k', lang: 'zh-TW', terrain: true, fetchFn });
    expect(fetchFn).toHaveBeenCalledWith(
      'https://tile.googleapis.com/v1/createSession?key=k',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(maps.standard.url).toBe('https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=R1&key=k');
    expect(maps.standard.google).toEqual({ session: 'R1', key: 'k' });
    expect(maps.terrain?.url).toBe('https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=T1&key=k');
  });

  it('only asks for terrain when the map offers it', async () => {
    const fetchFn = vi.fn(async () => okSession('R1'));
    const maps = await chooseBasemaps({ key: 'k', lang: 'en', terrain: false, fetchFn });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(maps.terrain).toBeNull();
  });

  it('falls back to free tiles when Google refuses the key', async () => {
    const fetchFn = vi.fn(async () => new Response('denied', { status: 403 }));
    const maps = await chooseBasemaps({ key: 'bad', lang: 'en', terrain: true, fetchFn });
    expect(maps.standard).toEqual(FREE_TILES.standard);
    expect(maps.terrain).toEqual(FREE_TILES.terrain);
  });
});

describe('sessionRequest', () => {
  it('asks for sharp Japanese-region tiles in the page language', () => {
    expect(sessionRequest('standard', 'zh-TW')).toEqual({
      mapType: 'roadmap', language: 'zh-TW', region: 'JP', scale: 'scaleFactor2x', highDpi: true,
    });
    expect(sessionRequest('terrain', 'en')).toEqual({
      mapType: 'terrain', language: 'en', region: 'JP', scale: 'scaleFactor2x', highDpi: true, layerTypes: ['layerRoadmap'],
    });
  });
});

describe('googleCopyright', () => {
  it('reads the copyright Google requires for the visible area', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ copyright: 'Map data ©2026 Google, ZENRIN', maxZoomRects: [] })));
    const text = await googleCopyright({ session: 'R1', key: 'k' }, 7, { north: 45, south: 31, east: 146, west: 129 }, fetchFn);
    expect(text).toBe('Map data ©2026 Google, ZENRIN');
    expect(fetchFn).toHaveBeenCalledWith(
      'https://tile.googleapis.com/tile/v1/viewport?session=R1&key=k&zoom=7&north=45&south=31&east=146&west=129',
    );
  });
});
