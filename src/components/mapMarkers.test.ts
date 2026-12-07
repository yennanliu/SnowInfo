import { MAP_TILES, markerColorVar, markersFor } from './mapMarkers';
import { makeResort } from '../test/fixtures';

describe('map helpers', () => {
  it('uses OSM base tiles and the OpenSnowMap piste overlay, each with attribution', () => {
    expect(MAP_TILES.base.url).toBe('https://tile.openstreetmap.org/{z}/{x}/{y}.png');
    expect(MAP_TILES.base.attribution).toMatch(/OpenStreetMap/);
    expect(MAP_TILES.pistes.url).toBe('https://tiles.opensnowmap.org/pistes/{z}/{x}/{y}.png');
    expect(MAP_TILES.pistes.attribution).toMatch(/OpenSnowMap/);
  });

  it('colours each status with its CSS variable', () => {
    expect(markerColorVar('open')).toBe('var(--st-open)');
  });

  it('builds one marker per resort with position, name and link', () => {
    const v = {
      resort: makeResort({ id: 'furano', location: { lat: 43.3, lon: 142.4 } }),
      status: { status: 'open' as const, source: 'estimated' as const },
      conditions: null,
    };
    expect(markersFor([v], 'en')).toEqual([
      { id: 'furano', lat: 43.3, lon: 142.4, status: 'open', title: 'Furano Ski Area', subtitle: '富良野スキー場', href: '#/resort/furano', statusLabel: 'Open' },
    ]);
  });
});
