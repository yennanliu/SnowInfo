import { flagHtml, MAP_TILES, markerColorVar, markersFor, statusLegend } from './mapMarkers';
import { makeResort } from '../test/fixtures';

describe('map helpers', () => {
  it('uses the OpenSnowMap piste overlay, with attribution', () => {
    expect(MAP_TILES.pistes.url).toBe('https://tiles.opensnowmap.org/pistes/{z}/{x}/{y}.png');
    expect(MAP_TILES.pistes.attribution).toMatch(/OpenSnowMap/);
  });

  it('colours each status with its CSS variable', () => {
    expect(markerColorVar('open')).toBe('var(--st-open)');
  });

  it('draws each resort as a flag in its status colour, hidden from screen readers', () => {
    const html = flagHtml('ready_to_open');
    expect(html).toContain('var(--st-ready_to_open)');
    expect(html).toMatch(/^<svg[^>]*aria-hidden="true"/);
  });

  it('builds one marker per resort with position, name, link and snow depth when known', () => {
    const v = {
      resort: makeResort({ id: 'furano', location: { lat: 43.3, lon: 142.4 } }),
      status: { status: 'open' as const, source: 'estimated' as const },
      conditions: null,
    };
    expect(markersFor([v], 'en')).toEqual([
      { id: 'furano', lat: 43.3, lon: 142.4, status: 'open', title: 'Furano Ski Area', subtitle: '富良野スキー場', href: '#/resort/furano', statusLabel: 'Open', snow: '', linkLabel: 'View resort' },
    ]);
    const withSnow = { ...v, conditions: { snowDepthCm: 85, snowfall7dCm: 0, forecast3dCm: 0, daily: [], tempC: 0, fetchedAt: '' } };
    expect(markersFor([withSnow], 'zh-TW')[0]?.snow).toBe('積雪約 85 cm');
  });

  it('explains only the flag colours on the map, in status order', () => {
    const m = (status: 'open' | 'no_snow') => ({ status } as Parameters<typeof statusLegend>[0][number]);
    expect(statusLegend([m('no_snow'), m('open'), m('open')], 'en')).toEqual({
      title: 'Flag colours',
      items: [{ status: 'open', label: 'Open' }, { status: 'no_snow', label: 'No snow yet' }],
    });
  });
});
