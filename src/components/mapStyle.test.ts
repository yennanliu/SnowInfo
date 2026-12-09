import type { StyleSpecification } from 'maplibre-gl';
import { FREE_TILES } from './basemaps';
import { buildStyle, GLYPHS, highlightFilter, labelField, localize, pisteGeoJSON, VECTOR_STYLES } from './mapStyle';

const vector: StyleSpecification = {
  version: 8,
  sources: { openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  layers: [
    { id: 'background', type: 'background' },
    { id: 'water', type: 'fill', source: 'openmaptiles', 'source-layer': 'water' },
    { id: 'place_city', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place', layout: { 'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']] } },
    { id: 'housenumber', type: 'symbol', source: 'openmaptiles', 'source-layer': 'housenumber', layout: { 'text-field': '{housenumber}' } },
  ],
};
const fetchStyle = vi.fn(async () => new Response(JSON.stringify(vector)));

describe('labelField', () => {
  it('prefers English names in English, and the Japanese kanji names in Traditional Chinese', () => {
    expect(labelField('en')).toEqual(['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']]);
    // The tiles have Simplified (zh-Hans) but no Traditional names; kanji read naturally for Taiwanese readers.
    expect(labelField('zh-TW')).toEqual(['coalesce', ['get', 'name:zh-Hant'], ['get', 'name:ja'], ['get', 'name']]);
  });
});

describe('localize', () => {
  it('switches place and road labels to the reader’s language, leaving house numbers alone', () => {
    const out = localize(vector, 'en');
    const field = (id: string) => out.layers.find((l) => l.id === id)?.layout as Record<string, unknown> | undefined;
    expect(field('place_city')?.['text-field']).toEqual(labelField('en'));
    expect(field('housenumber')?.['text-field']).toBe('{housenumber}');
  });
});

describe('pisteGeoJSON', () => {
  it('turns runs and lifts into lon/lat lines with their difficulty and hover label', () => {
    const fc = pisteGeoJSON(
      { runs: [{ name: 'A', difficulty: 'easy', line: [[43, 142], [43.1, 142.1]] }], lifts: [{ type: 'gondola', line: [[43, 142], [43.2, 142.2]] }] },
      (r) => `run ${r.name ?? ''}`,
      (l) => `lift ${l.type}`,
    );
    expect(fc.features).toEqual([
      { type: 'Feature', properties: { kind: 'run', difficulty: 'easy', label: 'run A', name: 'A', idx: 0 }, geometry: { type: 'LineString', coordinates: [[142, 43], [142.1, 43.1]] } },
      { type: 'Feature', properties: { kind: 'lift', difficulty: '', label: 'lift gondola', name: '', idx: -1 }, geometry: { type: 'LineString', coordinates: [[142, 43], [142.2, 43.2]] } },
    ]);
  });
});

describe('pisteGeoJSON run names', () => {
  it('writes the name given for each run, by index', () => {
    const fc = pisteGeoJSON(
      { runs: [{ name: '北かべ', difficulty: 'expert', line: [[43, 142], [43.1, 142.1]] }], lifts: [{ name: 'Pair 1', type: 'chair_lift', line: [[43, 142], [43.2, 142.2]] }] },
      () => '',
      () => '',
      (_, i) => `run ${i}: 北壁`,
    );
    expect(fc.features.map((f) => f.properties.name)).toEqual(['run 0: 北壁', 'Pair 1']);
  });
});

describe('buildStyle', () => {
  const free = { standard: FREE_TILES.standard, terrain: null, photo: FREE_TILES.photo };
  const empty = { type: 'FeatureCollection' as const, features: [] };

  it('uses the OpenFreeMap vector map, light or dark, localized, with runs and lifts on top', async () => {
    const style = await buildStyle({ kind: 'standard', maps: free, dark: true, lang: 'en', pistes: empty, snowMap: false }, fetchStyle);
    expect(fetchStyle).toHaveBeenCalledWith(VECTOR_STYLES.dark);
    const ids = style.layers.map((l) => l.id);
    expect(ids.slice(0, 2)).toEqual(['background', 'water']);
    expect(ids.slice(-5)).toEqual(['runs-highlight', 'runs-casing', 'runs', 'runs-freeride', 'lifts']);
    expect(style.sources.pistes).toEqual({ type: 'geojson', data: empty });
  });

  it('writes run and lift names on top when asked, without other label changes', async () => {
    const plain = await buildStyle({ kind: 'standard', maps: free, dark: false, lang: 'en', pistes: empty, snowMap: false }, fetchStyle);
    expect(plain.layers.map((l) => l.id)).not.toContain('runs-label');
    const named = await buildStyle({ kind: 'standard', maps: free, dark: false, lang: 'en', pistes: empty, snowMap: false, pisteNames: true }, fetchStyle);
    expect(named.layers.map((l) => l.id).slice(-2)).toEqual(['lifts-label', 'runs-label']);
    const runs = named.layers.find((l) => l.id === 'runs-label');
    expect(runs).toMatchObject({ type: 'symbol', layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'] } });
    expect(named.glyphs).toBe(vector.glyphs);
  });

  it('adds fonts for run names to raster base maps, which have none', async () => {
    const style = await buildStyle({ kind: 'photo', maps: free, dark: true, lang: 'en', pistes: empty, snowMap: false, pisteNames: true }, fetchStyle);
    expect(style.glyphs).toBe(GLYPHS);
    expect(style.layers.find((l) => l.id === 'runs-label')?.paint).toMatchObject({ 'text-halo-color': '#0b1118' });
  });

  it('adds the OpenSnowMap overlay only when there are no saved runs', async () => {
    const style = await buildStyle({ kind: 'standard', maps: free, dark: false, lang: 'en', pistes: empty, snowMap: true }, fetchStyle);
    expect(style.layers.map((l) => l.id)).toContain('snowmap');
  });

  it('shades the hills from elevation tiles for terrain, under the labels', async () => {
    const style = await buildStyle({ kind: 'terrain', maps: free, dark: false, lang: 'en', pistes: empty, snowMap: false }, fetchStyle);
    const ids = style.layers.map((l) => l.id);
    expect(ids.indexOf('hillshade')).toBeLessThan(ids.indexOf('place_city'));
    expect(style.sources.dem).toMatchObject({ type: 'raster-dem', encoding: 'terrarium' });
  });

  it('shows GSI aerial photos as a raster map', async () => {
    const style = await buildStyle({ kind: 'photo', maps: free, dark: false, lang: 'en', pistes: empty, snowMap: false }, fetchStyle);
    expect(style.sources.base).toMatchObject({ type: 'raster', tiles: [FREE_TILES.photo.url], maxzoom: 18 });
    expect(style.layers[0]).toMatchObject({ id: 'base', type: 'raster' });
  });

  it('uses Google tiles as a raster map when a key works', async () => {
    const google = { ...FREE_TILES.standard, url: 'https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=S&key=k', google: { session: 'S', key: 'k' } };
    const style = await buildStyle(
      { kind: 'standard', maps: { standard: google, terrain: null, photo: FREE_TILES.photo }, dark: false, lang: 'en', pistes: empty, snowMap: false },
      fetchStyle,
    );
    expect(style.sources.base).toMatchObject({ type: 'raster', tiles: [google.url] });
  });
});

describe('buildStyle fallback', () => {
  it('uses the GSI pale map when the vector map is unavailable', async () => {
    const style = await buildStyle(
      { kind: 'terrain', maps: { standard: FREE_TILES.standard, terrain: null, photo: FREE_TILES.photo }, dark: false, lang: 'en', pistes: { type: 'FeatureCollection', features: [] }, snowMap: false, noVector: true },
      fetchStyle,
    );
    expect(style.sources.base).toMatchObject({ type: 'raster', tiles: [FREE_TILES.standard.url] });
    expect(style.layers.map((l) => l.id)).not.toContain('hillshade');
  });
});

describe('highlightFilter', () => {
  it('picks runs by index', () => {
    expect(highlightFilter([2, 5])).toEqual(['all', ['==', ['get', 'kind'], 'run'], ['in', ['get', 'idx'], ['literal', [2, 5]]]]);
  });
});
