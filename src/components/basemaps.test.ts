import { chooseBasemaps, FREE_TILES, googleCopyright, sessionRequest } from './basemaps';

const okSession = (session: string) =>
  new Response(JSON.stringify({ session, expiry: '1999999999', tileWidth: 512, tileHeight: 512, imageFormat: 'png' }));

describe('chooseBasemaps', () => {
  it('uses free tiles when no Google Maps key is configured, without calling Google', async () => {
    const fetchFn = vi.fn();
    const maps = await chooseBasemaps({ key: '', lang: 'en', layers: true, fetchFn });
    expect(maps).toEqual({ standard: FREE_TILES.standard, terrain: FREE_TILES.terrain, photo: FREE_TILES.photo });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('uses the Japan GSI pale map and aerial photos, credited as Japan’s map agency asks', () => {
    expect(FREE_TILES.standard.url).toBe('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png');
    expect(FREE_TILES.photo.url).toBe('https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg');
    for (const b of [FREE_TILES.standard, FREE_TILES.photo]) {
      expect(b.attribution).toContain('<a href="https://maps.gsi.go.jp/development/ichiran.html">地理院タイル</a>');
      expect(b.maxNativeZoom).toBe(18);
    }
    // The pale map starts at zoom 5; below that its tiles are scaled up instead of left blank.
    expect(FREE_TILES.standard.minNativeZoom).toBe(5);
  });

  it('uses Google road and terrain tiles when a key is configured', async () => {
    const fetchFn = vi.fn(async (_url: string, init?: RequestInit) =>
      okSession(JSON.parse(String(init?.body)).mapType === 'terrain' ? 'T1' : 'R1'));
    const maps = await chooseBasemaps({ key: 'k', lang: 'zh-TW', layers: true, fetchFn });
    expect(fetchFn).toHaveBeenCalledWith(
      'https://tile.googleapis.com/v1/createSession?key=k',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(maps.standard.url).toBe('https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=R1&key=k');
    expect(maps.standard.google).toEqual({ session: 'R1', key: 'k' });
    expect(maps.terrain?.url).toBe('https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=T1&key=k');
    // Aerial photos stay GSI's: they show the ski slopes in detail.
    expect(maps.photo).toEqual(FREE_TILES.photo);
  });

  it('only asks for terrain when the map offers a layer switch', async () => {
    const fetchFn = vi.fn(async () => okSession('R1'));
    const maps = await chooseBasemaps({ key: 'k', lang: 'en', layers: false, fetchFn });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(maps.terrain).toBeNull();
    expect(maps.photo).toBeNull();
  });

  it('falls back to free tiles when Google refuses the key', async () => {
    const fetchFn = vi.fn(async () => new Response('denied', { status: 403 }));
    const maps = await chooseBasemaps({ key: 'bad', lang: 'en', layers: true, fetchFn });
    expect(maps).toEqual({ standard: FREE_TILES.standard, terrain: FREE_TILES.terrain, photo: FREE_TILES.photo });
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
