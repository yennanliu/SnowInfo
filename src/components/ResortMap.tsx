/* eslint-disable react-hooks/exhaustive-deps --
 * The map's effects are keyed on value keys (boundsKey, viewKey, labelKey,
 * highlightKey, the Google session), not on the arrays and objects they come
 * from: a parent that passes a new array with the same contents must not
 * recreate the map, rebuild its style or zoom it again. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { GeoJSONSource, Map as MapLibreMap, Marker, Popup } from 'maplibre-gl';
// MapLibre loads its worker from next to its own module, which bundling breaks; ship it as an asset instead.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { pisteBounds, type LatLon, type Lift, type PisteData, type Run } from '../data/pistes';
import type { Lang } from '../i18n';
import { SNOW_STATUSES } from '../types';
import { useDarkTheme } from '../useDarkTheme';
import { chooseBasemaps, googleCopyright, GOOGLE_KEY, type Basemap } from './basemaps';
import { flagHtml, type MarkerData } from './mapMarkers';
import { buildStyle, highlightFilter, pisteGeoJSON, routeGeoJSON, type BaseKind, type RouteLine } from './mapStyle';

type MapLibre = typeof import('maplibre-gl');

/**
 * MapLibre's code and its stylesheet, fetched together the first time a map is
 * shown, so neither is in the main bundle.
 */
const loadMapLibre = (): Promise<MapLibre> =>
  Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')]).then(([ml]) => ml);
export type Bounds = [[number, number], [number, number]];
type Basemaps = { standard: Basemap; terrain: Basemap | null; photo: Basemap | null };

interface Props {
  markers: MarkerData[];
  /** Show runs and lifts: drawn from `pisteData` when there is some, else the OpenSnowMap overlay. */
  pistes?: boolean;
  pisteData?: PisteData | null;
  runLabel?: (r: Run) => string;
  /** Write run and lift names along the lines; `runName` gives the text for each run. */
  pisteNames?: boolean;
  runName?: (r: Run, idx: number) => string;
  /** Changes when the label functions give new text, e.g. once official course names arrive. */
  labelKey?: string;
  /** Indexes of runs in `pisteData` to highlight and zoom to, e.g. a course picked in the table. */
  highlight?: number[];
  liftLabel?: (l: Lift) => string;
  /** Names for the base-map switch. Without them there is no switch. */
  layerNames?: { standard: string; photo: string; terrain: string };
  /** Label for a 3D terrain toggle; without it there is none. */
  threeD?: string;
  /** Turn 3D terrain on (when this becomes true); the reader can still switch it off. */
  tilt?: boolean;
  /** A planned route to draw over the runs and zoom to. */
  route?: RouteLine[];
  /** Numbered points along the route, e.g. where you change from a lift to a run. */
  stops?: { at: LatLon; label: string; title: string }[];
  /** Called with the point clicked on the map. The map shows a crosshair while it is set. */
  onPick?: (p: LatLon) => void;
  /** On touch screens, let one finger scroll the page until the map is tapped. */
  tapToMove?: string;
  /** Fixed view. */
  center?: [number, number];
  zoom?: number;
  /** Area to show, e.g. all of Japan. Without center or bounds the map fits the markers. */
  bounds?: Bounds;
  /** Zoom to the markers instead of `bounds`, e.g. while a place filter is set. */
  fitToMarkers?: boolean;
  /** The view is re-applied only when this changes, so status chips don't move the map. */
  viewKey?: string;
  label: string;
  /** Flag colours to explain, e.g. on the list map. */
  legend?: { title: string; items: { status: string; label: string }[] };
  /** Language of the map labels. */
  lang: Lang;
  class?: string;
}

/** [[lat, lon], [lat, lon]] -> [[west, south], [east, north]]. */
const lngLatBounds = (b: Bounds): [[number, number], [number, number]] => [
  [Math.min(b[0][1], b[1][1]), Math.min(b[0][0], b[1][0])],
  [Math.max(b[0][1], b[1][1]), Math.max(b[0][0], b[1][0])],
];
const markerBounds = (ms: MarkerData[]): Bounds => [
  [Math.min(...ms.map((m) => m.lat)), Math.min(...ms.map((m) => m.lon))],
  [Math.max(...ms.map((m) => m.lat)), Math.max(...ms.map((m) => m.lon))],
];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function popupContent(m: MarkerData): HTMLElement {
  // Built with DOM APIs so resort names are never parsed as HTML.
  const root = el('div', 'map-popup');
  const title = el('a', 'map-popup__title', m.title);
  title.href = m.href;
  const status = el('span', `map-popup__status map-popup__status--${m.status}`, m.statusLabel);
  root.append(title, el('div', 'map-popup__sub', m.subtitle), status);
  if (m.snow) root.append(el('div', 'map-popup__snow', m.snow));
  const more = el('a', 'map-popup__more', `${m.linkLabel} →`);
  more.href = m.href;
  root.append(more);
  return root;
}

const STATUS_RANK = Object.fromEntries(SNOW_STATUSES.map((s, i) => [s, i])) as Record<string, number>;
const EMPTY_STYLE = { version: 8 as const, sources: {}, layers: [] };
const isTouch = () => typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
const flagSize = (zoom: number) => (zoom < 7 ? 'small' : zoom < 9 ? 'medium' : 'large');

export function ResortMap({
  markers, pistes = false, pisteData = null, runLabel, liftLabel, pisteNames = false, runName, labelKey = '', layerNames, threeD, tapToMove,
  highlight, center, zoom = 5, bounds, fitToMarkers = false, viewKey = '', label, legend, lang, class: className,
  tilt = false, route, stops, onPick,
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState<{ ml: MapLibre; map: MapLibreMap } | null>(null);
  const [maps, setMaps] = useState<Basemaps | null>(null);
  const [kind, setKind] = useState<BaseKind>('standard');
  const [tilted, setTilted] = useState(false);
  const [styleTick, setStyleTick] = useState(0);
  const [locked, setLocked] = useState(false);
  const [credit, setCredit] = useState('');
  const dark = useDarkTheme();
  const boundsKey = bounds ? bounds.flat().join(',') : '';
  useEffect(() => {
    if (tilt) setTilted(true);
  }, [tilt]);
  const pick = useRef(onPick);
  pick.current = onPick;

  // Size classes (map--trail, map--full…) go on with classList: MapLibre adds its own classes to this
  // element, and a `class` attribute that changes on re-render would wipe them (as full screen did).
  // A layout effect, declared before the map is created, so the map starts at its final size.
  useLayoutEffect(() => {
    const node = box.current;
    const names = (className ?? '').split(/\s+/).filter(Boolean);
    if (!node || !names.length) return;
    node.classList.add(...names);
    return () => node.classList.remove(...names);
  }, [className]);

  // Create the map once per view setting; style, flags and runs are updated separately below.
  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | null = null;
    void loadMapLibre().then((ml) => {
      if (cancelled || !box.current) return;
      ml.setWorkerUrl(new URL(workerUrl, document.baseURI).href);
      const lock = Boolean(tapToMove) && isTouch();
      const created = new ml.Map({
        container: box.current,
        style: EMPTY_STYLE,
        ...(center ? { center: [center[1], center[0]] as [number, number], zoom: zoom - 1 } : {}),
        ...(!center && bounds ? { bounds: lngLatBounds(bounds) } : {}),
        ...(!center && !bounds ? { center: [138.5, 38.5] as [number, number], zoom: 4 } : {}),
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        maxPitch: 70,
        renderWorldCopies: false,
        dragPan: !lock,
      });
      map = created;
      // Phones zoom with two fingers; their zoom buttons go to the bottom right, as in phone map apps,
      // leaving the top of a narrow map to the base-map switch.
      created.addControl(new ml.NavigationControl({ showCompass: false }), isTouch() ? 'bottom-right' : 'top-left');
      created.touchZoomRotate.disableRotation();
      if (lock) created.touchZoomRotate.disable();
      // Smaller flags when zoomed out, so a whole region's resorts don't pile up.
      const sizeFlags = () => { created.getContainer().dataset.flags = flagSize(created.getZoom()); };
      created.on('zoomend', sizeFlags);
      sizeFlags();
      created.on('style.load', () => setStyleTick((n) => n + 1));
      // Run and lift names on hover (or tap).
      const hover = new ml.Popup({ closeButton: false, closeOnClick: false, className: 'map-hover', offset: 8 });
      for (const layer of ['runs', 'runs-freeride', 'lifts']) {
        created.on('mousemove', layer, (e) => {
          const text = String(e.features?.[0]?.properties?.label ?? '');
          created.getCanvas().style.cursor = 'pointer';
          if (text) hover.setLngLat(e.lngLat).setText(text).addTo(created);
        });
        created.on('mouseleave', layer, () => {
          created.getCanvas().style.cursor = '';
          hover.remove();
        });
        created.on('click', layer, (e) => {
          const text = String(e.features?.[0]?.properties?.label ?? '');
          if (text) hover.setLngLat(e.lngLat).setText(text).addTo(created);
        });
      }
      created.on('click', (e) => pick.current?.([e.lngLat.lat, e.lngLat.lng]));
      setLocked(lock);
      setReady({ ml, map: created });
    });
    return () => {
      cancelled = true;
      map?.remove();
      setReady(null);
    };
  }, [center?.[0], center?.[1], zoom, boundsKey]);

  // Google when a key works, else the free maps.
  useEffect(() => {
    let cancelled = false;
    void chooseBasemaps({ key: GOOGLE_KEY, lang, layers: Boolean(layerNames), fetchFn: (u, init) => fetch(u, init) }).then((m) => {
      if (!cancelled) setMaps(m);
    });
    return () => { cancelled = true; };
  }, [lang, Boolean(layerNames)]);

  // Label functions are often recreated each render; the labels only change with the data or language.
  const labels = useRef({ runLabel, liftLabel, runName });
  labels.current = { runLabel, liftLabel, runName };
  const pisteCollection = useMemo(
    () => pisteGeoJSON(
      pisteData ?? { runs: [], lifts: [] },
      labels.current.runLabel ?? ((r) => r.name ?? ''),
      labels.current.liftLabel ?? ((l) => l.name ?? ''),
      labels.current.runName,
    ),
    [pisteData, lang, labelKey],
  );

  // The whole style: rebuilt when the base map, theme, language or runs change.
  useEffect(() => {
    if (!ready || !maps) return;
    let cancelled = false;
    const options = { kind, maps, dark, lang, pistes: pisteCollection, snowMap: pistes && !pisteData, pisteNames };
    const apply = (style: Awaited<ReturnType<typeof buildStyle>>) => { if (!cancelled) ready.map.setStyle(style, { diff: false }); };
    void buildStyle(options, (u) => fetch(u))
      .then(apply)
      // OpenFreeMap unreachable: fall back to the GSI pale map.
      .catch(() => buildStyle({ ...options, noVector: true }, (u) => fetch(u)).then(apply));
    return () => { cancelled = true; };
  }, [ready, maps, kind, dark, lang, pisteCollection, pistes, pisteNames]);

  // 3D terrain: needs the elevation source, so it is set again after each style load.
  useEffect(() => {
    if (!ready || styleTick === 0) return;
    const { map } = ready;
    try {
      map.setTerrain(tilted ? { source: 'dem', exaggeration: 1.4 } : null);
    } catch {
      // A new style is still loading; its 'style.load' runs this again.
      return;
    }
    if (tilted) {
      map.dragRotate.enable();
      map.easeTo({ pitch: 62, duration: 900 });
    } else {
      map.dragRotate.disable();
      map.easeTo({ pitch: 0, bearing: 0, duration: 600 });
    }
  }, [ready, tilted, styleTick]);

  // Flags: one HTML marker per resort, coloured by status; open ones in front.
  useEffect(() => {
    if (!ready) return;
    const { ml, map } = ready;
    const added: Marker[] = [];
    for (const m of markers) {
      const node = el('div', `flag-marker flag-marker--${m.status}`);
      node.innerHTML = flagHtml(m.status);
      node.setAttribute('role', 'button');
      node.setAttribute('tabindex', '0');
      node.setAttribute('aria-label', `${m.title} · ${m.statusLabel}`);
      node.title = `${m.title} · ${m.statusLabel}`;
      node.style.zIndex = String((SNOW_STATUSES.length - (STATUS_RANK[m.status] ?? 0)) * 10);
      const popup: Popup = new ml.Popup({ className: 'map-popup-wrap', offset: [8, -34], maxWidth: '260px' }).setDOMContent(popupContent(m));
      const marker = new ml.Marker({ element: node, anchor: 'top-left', offset: [-7, -35] })
        .setLngLat([m.lon, m.lat])
        .setPopup(popup)
        .addTo(map);
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          marker.togglePopup();
        }
      });
      added.push(marker);
    }
    if (!center && !bounds) {
      if (markers.length > 1) map.fitBounds(lngLatBounds(markerBounds(markers)), { padding: 24, maxZoom: 8, animate: false });
      else if (markers[0]) map.jumpTo({ center: [markers[0].lon, markers[0].lat], zoom: 9 });
    }
    return () => added.forEach((x) => x.remove());
  }, [ready, markers]);

  // The chosen course: glow it and zoom to it; with none, show all the runs again.
  const highlightKey = (highlight ?? []).join(',');
  useEffect(() => {
    if (!ready || !pisteData || styleTick === 0) return;
    const { map } = ready;
    const runs = highlight ?? [];
    try {
      if (map.getLayer('runs-highlight')) map.setFilter('runs-highlight', highlightFilter(runs));
    } catch {
      // The style is being replaced; its 'style.load' runs this again.
    }
    const points = runs.flatMap((i) => pisteData.runs[i]?.line ?? []);
    if (!points.length) return;
    const lats = points.map((p) => p[0]);
    const lons = points.map((p) => p[1]);
    const b: Bounds = [[Math.min(...lats), Math.min(...lons)], [Math.max(...lats), Math.max(...lons)]];
    map.fitBounds(lngLatBounds(b), { padding: 60, maxZoom: 16, duration: 700 });
  }, [ready, pisteData, styleTick, highlightKey]);

  // The planned route: draw it and zoom to it. Set again after each style load, which empties the source.
  const routeKey = (route ?? []).map((s) => `${s.kind}:${s.line.length}:${s.line[0]?.join(',')}:${s.line[s.line.length - 1]?.join(',')}`).join('|');
  useEffect(() => {
    if (!ready || styleTick === 0) return;
    const { map } = ready;
    try {
      void (map.getSource('route') as GeoJSONSource | undefined)?.setData(routeGeoJSON(route ?? []));
    } catch {
      // The style is being replaced; its 'style.load' runs this again.
    }
  }, [ready, styleTick, routeKey]);
  useEffect(() => {
    const points = (route ?? []).flatMap((s) => s.line);
    if (!ready || !points.length) return;
    const lats = points.map((p) => p[0]);
    const lons = points.map((p) => p[1]);
    const b: Bounds = [[Math.min(...lats), Math.min(...lons)], [Math.max(...lats), Math.max(...lons)]];
    const camera = ready.map.cameraForBounds(lngLatBounds(b), { padding: 70, maxZoom: 16 });
    if (!camera) return;
    // A tilted view widens what is near the camera, so the flat fit would cut the route's ends: stand back a little.
    // The pitch is the one the map is heading for, as 3D may still be easing in when the route arrives.
    ready.map.easeTo({ ...camera, zoom: (camera.zoom ?? 14) - (tilted ? 0.7 : 0), pitch: tilted ? 62 : 0, duration: 700 });
  }, [ready, routeKey]);

  // Numbered stops along the route.
  const stopsKey = (stops ?? []).map((s) => `${s.label}:${s.at.join(',')}:${s.title}`).join('|');
  useEffect(() => {
    if (!ready) return;
    const added = (stops ?? []).map((s) => {
      const node = el('div', 'route-stop', s.label);
      node.title = s.title;
      return new ready.ml.Marker({ element: node }).setLngLat([s.at[1], s.at[0]]).addTo(ready.map);
    });
    return () => added.forEach((m) => m.remove());
  }, [ready, stopsKey]);

  // Zoom to the drawn runs when they arrive.
  useEffect(() => {
    if (!ready || !pisteData) return;
    const b = pisteBounds(pisteData);
    if (b) ready.map.fitBounds(lngLatBounds(b), { padding: 20, maxZoom: 15.5, animate: false });
  }, [ready, pisteData]);

  useEffect(() => {
    if (!ready || center || !bounds) return;
    const { map } = ready;
    if (fitToMarkers && markers.length > 1) {
      map.fitBounds(lngLatBounds(markerBounds(markers)), { padding: 24, maxZoom: 10, animate: false });
    } else if (fitToMarkers && markers[0]) {
      map.jumpTo({ center: [markers[0].lon, markers[0].lat], zoom: 10 });
    } else {
      map.fitBounds(lngLatBounds(bounds), { animate: false });
    }
    // Re-applied only on a new view request, not on every marker change.
  }, [ready, viewKey, fitToMarkers]);

  // Google's required credit, kept in step with the area on screen.
  const google = kind === 'photo' ? undefined : (kind === 'terrain' ? maps?.terrain : maps?.standard)?.google;
  useEffect(() => {
    if (!ready || !google) {
      setCredit('');
      return;
    }
    const { map } = ready;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const b = map.getBounds();
        const area = { north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() };
        void googleCopyright(google, Math.round(map.getZoom()), area, (u) => fetch(u)).then(setCredit).catch(() => {});
      }, 300);
    };
    map.on('moveend', update);
    update();
    return () => {
      clearTimeout(timer);
      map.off('moveend', update);
    };
  }, [ready, google?.session]);

  const unlock = () => {
    ready?.map.dragPan.enable();
    ready?.map.touchZoomRotate.enable();
    ready?.map.touchZoomRotate.disableRotation();
    setLocked(false);
  };

  const kinds: BaseKind[] = ['standard', 'photo', 'terrain'];
  return (
    <div class={onPick ? 'map-wrap map-wrap--picking' : 'map-wrap'}>
      <div ref={box} class="map" role="region" aria-label={label} />
      {(layerNames || threeD) && (
        <div class="map-switch">
          {layerNames && (
            <div class="map-switch__group" role="group" aria-label={label}>
              {kinds.map((k) => (
                <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
                  {layerNames[k]}
                </button>
              ))}
            </div>
          )}
          {threeD && (
            <button type="button" class="map-switch__3d" aria-pressed={tilted} onClick={() => setTilted(!tilted)}>
              {threeD}
            </button>
          )}
        </div>
      )}
      {google && <p class="map-credit"><strong>Google Maps</strong>{credit && ` · ${credit}`}</p>}
      {legend && legend.items.length > 0 && (
        <ul class="map-legend" aria-label={legend.title}>
          {legend.items.map((item) => (
            <li key={item.status}>
              <span class={`map-legend__flag st--${item.status}`} aria-hidden="true" />
              {item.label}
            </li>
          ))}
        </ul>
      )}
      {locked && tapToMove && (
        <button type="button" class="map__unlock" onClick={unlock}>
          {tapToMove}
        </button>
      )}
    </div>
  );
}
