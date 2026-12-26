import type {
  ExpressionSpecification, LayerSpecification, SourceSpecification, StyleSpecification,
} from 'maplibre-gl';
import { RUN_STYLE, LIFT_STYLE, type LatLon, type Lift, type PisteData, type Run } from '../data/pistes';
import type { Lang } from '../i18n';
import type { FeatureCollection, LineString } from 'geojson';
import type { Basemap } from './basemaps';
import { MAP_TILES } from './mapMarkers';

export type BaseKind = 'standard' | 'photo' | 'terrain';

/** OpenFreeMap vector styles: free, no key, OpenStreetMap data. */
export const VECTOR_STYLES = {
  light: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/dark',
} as const;

/** Mapzen terrain tiles on AWS Open Data: elevation for hill shading and 3D. */
export const DEM_SOURCE: SourceSpecification = {
  type: 'raster-dem',
  tiles: ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'],
  encoding: 'terrarium',
  tileSize: 256,
  maxzoom: 14,
  attribution: '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen terrain tiles</a>',
};

/** Label text in the reader's language, falling back to the local name. */
export function labelField(lang: Lang): ExpressionSpecification {
  return lang === 'en'
    ? ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']]
    : ['coalesce', ['get', 'name:zh-Hant'], ['get', 'name:ja'], ['get', 'name']];
}

/** Rewrites name labels (places, roads, peaks…) to `labelField`; refs and house numbers stay. */
export function localize(style: StyleSpecification, lang: Lang): StyleSpecification {
  const field = labelField(lang);
  const layers = style.layers.map((layer) => {
    if (layer.type !== 'symbol' || !layer.layout?.['text-field']) return layer;
    const text = JSON.stringify(layer.layout['text-field']);
    if (!text.includes('name') || /housenumber|ref/.test(text)) return layer;
    return { ...layer, layout: { ...layer.layout, 'text-field': field } } as LayerSpecification;
  });
  return { ...style, layers };
}

/**
 * `idx` is the run's index in PisteData.runs (-1 for lifts), so a run can be
 * highlighted. `label` is the hover text; `name` is what the map writes along
 * the line when run names are shown.
 */
export type PisteCollection = FeatureCollection<LineString, { kind: 'run' | 'lift'; difficulty: string; label: string; name: string; idx: number }>;

/** One step of a planned route: `kind` is run, connection, lift or walk. */
export interface RouteLine {
  kind: string;
  line: LatLon[];
}
export type RouteCollection = FeatureCollection<LineString, { kind: string }>;

/** A planned route as map lines. Each step is drawn as given, so only the part of a run that is used shows. */
export function routeGeoJSON(route: RouteLine[]): RouteCollection {
  return {
    type: 'FeatureCollection',
    features: route.map((s) => ({
      type: 'Feature',
      properties: { kind: s.kind },
      geometry: { type: 'LineString', coordinates: s.line.map(([lat, lon]) => [lon, lat]) },
    })),
  };
}

export const ROUTE_COLOR = '#7c3aed';

/** The planned route, above the runs and lifts: solid where you ski, dashed where you ride, dotted where you walk. */
function routeLayers(): LayerSpecification[] {
  const lineLayout = { 'line-cap': 'round', 'line-join': 'round' } as const;
  const kindIs = (...kinds: string[]): ExpressionSpecification => ['in', ['get', 'kind'], ['literal', kinds]];
  return [
    { id: 'route-casing', type: 'line', source: 'route', layout: lineLayout, paint: { 'line-color': '#ffffff', 'line-opacity': 0.95, 'line-width': 10 } },
    { id: 'route-ski', type: 'line', source: 'route', filter: kindIs('run', 'connection'), layout: lineLayout, paint: { 'line-color': ROUTE_COLOR, 'line-width': 6 } },
    { id: 'route-ride', type: 'line', source: 'route', filter: kindIs('lift'), paint: { 'line-color': ROUTE_COLOR, 'line-width': 6, 'line-dasharray': [1.6, 1] } },
    { id: 'route-walk', type: 'line', source: 'route', filter: kindIs('walk'), paint: { 'line-color': ROUTE_COLOR, 'line-width': 5, 'line-dasharray': [0.4, 1.2] } },
  ];
}

/** Fonts for run and lift names; OpenFreeMap serves them for any base map. */
export const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const LABEL_FONT = ['Noto Sans Bold'];

/** Layer filter for the highlighted runs. */
export const highlightFilter = (runs: number[]): ExpressionSpecification =>
  ['all', ['==', ['get', 'kind'], 'run'], ['in', ['get', 'idx'], ['literal', runs]]];

export function pisteGeoJSON(
  data: PisteData,
  runLabel: (r: Run) => string,
  liftLabel: (l: Lift) => string,
  runName: (r: Run, idx: number) => string = (r) => r.name ?? '',
): PisteCollection {
  const line = (points: [number, number][]): LineString => ({ type: 'LineString', coordinates: points.map(([lat, lon]) => [lon, lat]) });
  return {
    type: 'FeatureCollection',
    features: [
      ...data.runs.map((r, idx) => ({ type: 'Feature' as const, properties: { kind: 'run' as const, difficulty: r.difficulty, label: runLabel(r), name: runName(r, idx), idx }, geometry: line(r.line) })),
      ...data.lifts.map((l) => ({ type: 'Feature' as const, properties: { kind: 'lift' as const, difficulty: '', label: liftLabel(l), name: l.name ?? '', idx: -1 }, geometry: line(l.line) })),
    ],
  };
}

const byDifficulty = <T,>(pick: (s: (typeof RUN_STYLE)[keyof typeof RUN_STYLE]) => T, fallback: T): ExpressionSpecification =>
  ['match', ['get', 'difficulty'], ...Object.entries(RUN_STYLE).flatMap(([d, s]) => [d, pick(s)]), fallback] as unknown as ExpressionSpecification;

/** Run and lift names written along their lines, for the full trail map. */
export function pisteLabelLayers(dark: boolean): LayerSpecification[] {
  const halo = dark ? '#0b1118' : '#ffffff';
  const named: ExpressionSpecification = ['!=', ['get', 'name'], ''];
  return [
    {
      id: 'lifts-label', type: 'symbol', source: 'pistes', minzoom: 13,
      filter: ['all', ['==', ['get', 'kind'], 'lift'], named],
      layout: {
        'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': LABEL_FONT, 'text-size': 11,
        'text-letter-spacing': 0.02, 'symbol-spacing': 320, 'text-max-angle': 30,
      },
      paint: { 'text-color': LIFT_STYLE.color, 'text-halo-color': halo, 'text-halo-width': 1.6 },
    },
    {
      id: 'runs-label', type: 'symbol', source: 'pistes', minzoom: 12.5,
      filter: ['all', ['==', ['get', 'kind'], 'run'], named],
      layout: {
        'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': LABEL_FONT,
        'text-size': ['interpolate', ['linear'], ['zoom'], 13, 11, 16, 14], 'symbol-spacing': 260, 'text-max-angle': 35,
        'text-padding': 4,
      },
      paint: {
        'text-color': dark ? byDifficulty((s) => (s.color === '#111827' ? '#e6edf3' : s.color), '#9aa8b5') : byDifficulty((s) => s.color, '#4b5563'),
        'text-halo-color': halo, 'text-halo-width': 1.8, 'text-halo-blur': 0.4,
      },
    },
  ];
}

/** Runs (Japanese trail-map colours, white casing so they read on photos) and dashed lifts. */
function pisteLayers(): LayerSpecification[] {
  const isRun: ExpressionSpecification = ['==', ['get', 'kind'], 'run'];
  const lineLayout = { 'line-cap': 'round', 'line-join': 'round' } as const;
  return [
    // A glow under the chosen course; ResortMap sets its filter.
    { id: 'runs-highlight', type: 'line', source: 'pistes', filter: highlightFilter([]), layout: lineLayout, paint: { 'line-color': '#facc15', 'line-opacity': 0.95, 'line-width': ['+', byDifficulty((s) => s.weight, 3), 12], 'line-blur': 1.5 } },
    { id: 'runs-casing', type: 'line', source: 'pistes', filter: isRun, layout: lineLayout, paint: { 'line-color': '#ffffff', 'line-opacity': 0.85, 'line-width': ['+', byDifficulty((s) => s.weight, 3), 2.5] } },
    { id: 'runs', type: 'line', source: 'pistes', filter: ['all', isRun, ['!=', ['get', 'difficulty'], 'freeride']], layout: lineLayout, paint: { 'line-color': byDifficulty((s) => s.color, '#6b7280'), 'line-width': byDifficulty((s) => s.weight, 3) } },
    { id: 'runs-freeride', type: 'line', source: 'pistes', filter: ['all', isRun, ['==', ['get', 'difficulty'], 'freeride']], paint: { 'line-color': RUN_STYLE.freeride.color, 'line-width': RUN_STYLE.freeride.weight, 'line-dasharray': [2, 1.6] } },
    { id: 'lifts', type: 'line', source: 'pistes', filter: ['==', ['get', 'kind'], 'lift'], paint: { 'line-color': LIFT_STYLE.color, 'line-width': LIFT_STYLE.weight, 'line-dasharray': [3, 2] } },
  ];
}

function rasterSource(b: Basemap): SourceSpecification {
  return {
    type: 'raster',
    tiles: [b.url],
    tileSize: 256,
    minzoom: b.minNativeZoom ?? 0,
    maxzoom: b.maxNativeZoom ?? b.maxZoom,
    attribution: b.attribution,
  };
}

const rasterBase = (b: Basemap): StyleSpecification => ({
  version: 8,
  sources: { base: rasterSource(b) },
  layers: [{ id: 'base', type: 'raster', source: 'base' }],
});

const styleCache = new Map<string, Promise<StyleSpecification>>();
function loadVector(url: string, fetchFn: (u: string) => Promise<Response>): Promise<StyleSpecification> {
  let p = styleCache.get(url);
  if (!p) {
    p = fetchFn(url).then((r) => {
      if (!r.ok) throw new Error(`Map style ${url}: HTTP ${r.status}`);
      return r.json() as Promise<StyleSpecification>;
    });
    p.catch(() => styleCache.delete(url));
    styleCache.set(url, p);
  }
  return p;
}

export interface StyleOptions {
  kind: BaseKind;
  maps: { standard: Basemap; terrain: Basemap | null; photo: Basemap | null };
  dark: boolean;
  lang: Lang;
  pistes: PisteCollection;
  /** The OpenSnowMap raster overlay, for resorts without saved runs. */
  snowMap: boolean;
  /** Use the raster pale map instead of the vector map, e.g. when OpenFreeMap is unreachable. */
  noVector?: boolean;
  /** Write run and lift names along their lines. */
  pisteNames?: boolean;
}

/** The full map style: base map, optional hill shading, then the piste overlays. */
export async function buildStyle(o: StyleOptions, fetchFn: (u: string) => Promise<Response>): Promise<StyleSpecification> {
  let base: StyleSpecification;
  const google = o.kind === 'terrain' ? o.maps.terrain : o.maps.standard;
  if (o.kind === 'photo' && o.maps.photo) base = rasterBase(o.maps.photo);
  else if (google?.google) base = rasterBase(google);
  else if (o.noVector) base = rasterBase(o.maps.standard);
  else base = localize(await loadVector(o.dark ? VECTOR_STYLES.dark : VECTOR_STYLES.light, fetchFn), o.lang);

  const layers = [...base.layers];
  if (o.kind === 'terrain' && !google?.google && !o.noVector) {
    // Under the first label layer, so names stay readable.
    const firstLabel = layers.findIndex((l) => l.type === 'symbol');
    const shade: LayerSpecification = {
      id: 'hillshade', type: 'hillshade', source: 'dem',
      paint: { 'hillshade-exaggeration': 0.55, 'hillshade-shadow-color': o.dark ? '#000000' : '#47566b' },
    };
    layers.splice(firstLabel === -1 ? layers.length : firstLabel, 0, shade);
  }
  if (o.snowMap) {
    layers.push({ id: 'snowmap', type: 'raster', source: 'snowmap' });
  }
  layers.push(...pisteLayers(), ...routeLayers());
  if (o.pisteNames) layers.push(...pisteLabelLayers(o.dark));

  return {
    ...base,
    ...(o.pisteNames && !base.glyphs ? { glyphs: GLYPHS } : {}),
    sources: {
      ...base.sources,
      dem: DEM_SOURCE,
      pistes: { type: 'geojson', data: o.pistes },
      // Filled by ResortMap when there is a route to show.
      route: { type: 'geojson', data: routeGeoJSON([]) },
      ...(o.snowMap
        ? { snowmap: { type: 'raster', tiles: [MAP_TILES.pistes.url], tileSize: 256, maxzoom: MAP_TILES.pistes.maxZoom, attribution: MAP_TILES.pistes.attribution } }
        : {}),
    },
    layers,
  };
}
