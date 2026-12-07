import { useEffect, useRef, useState } from 'preact/hooks';
import type { LayerGroup, Map as LeafletMap, TileLayer } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LIFT_STYLE, pisteBounds, RUN_STYLE, type Lift, type PisteData, type Run } from '../data/pistes';
import type { Lang } from '../i18n';
import { SNOW_STATUSES } from '../types';
import { chooseBasemaps, googleCopyright, GOOGLE_KEY, type Basemap } from './basemaps';
import { flagHtml, MAP_TILES, type MarkerData } from './mapMarkers';

type Leaflet = typeof import('leaflet');
export type Bounds = [[number, number], [number, number]];

interface Props {
  markers: MarkerData[];
  /** Show runs and lifts: drawn from `pisteData` when there is some, else the OpenSnowMap overlay. */
  pistes?: boolean;
  pisteData?: PisteData | null;
  runLabel?: (r: Run) => string;
  liftLabel?: (l: Lift) => string;
  /** Names for the base-layer switch (standard / terrain). Without them there is no switch. */
  layerNames?: { standard: string; photo: string; terrain: string };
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
  /** Language of Google's map labels. */
  lang: Lang;
  class?: string;
}

/** Japan, roughly centred so Hokkaido to Kyushu fits. */
const JAPAN: [number, number] = [38.5, 138.5];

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

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Keeps Google's required credit in step with the area on screen. */
function trackGoogleCredit(map: LeafletMap, google: NonNullable<Basemap['google']>, isActive: () => boolean) {
  let shown = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const update = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const b = map.getBounds();
      const box = { north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() };
      void googleCopyright(google, Math.round(map.getZoom()), box, (u) => fetch(u)).then((text) => {
        const next = text && isActive() ? escapeHtml(text) : '';
        if (next === shown) return;
        if (shown) map.attributionControl.removeAttribution(shown);
        if (next) map.attributionControl.addAttribution(next);
        shown = next;
      }).catch(() => {});
    }, 300);
  };
  map.on('moveend baselayerchange', update);
  update();
}

const isTouch = () => typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

export function ResortMap({
  markers, pistes = false, pisteData = null, runLabel, liftLabel, layerNames, tapToMove,
  center, zoom = 5, bounds, fitToMarkers = false, viewKey = '', label, legend, lang, class: className,
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState<{ L: Leaflet; map: LeafletMap; layer: LayerGroup; pisteLayer: LayerGroup; snowMap: TileLayer | null } | null>(null);
  const [locked, setLocked] = useState(false);
  const boundsKey = bounds ? bounds.flat().join(',') : '';

  // Create the map once per view setting; markers and runs are updated separately below.
  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | null = null;
    void import('leaflet').then((L) => {
      if (cancelled || !box.current) return;
      const lock = Boolean(tapToMove) && isTouch();
      // Quarter zoom steps let all of Japan fill the map instead of snapping to a wider view.
      map = L.map(box.current, { preferCanvas: true, dragging: !lock, tapHold: false, zoomSnap: 0.25 });
      if (center) map.setView(center, zoom);
      else if (bounds) map.fitBounds(bounds);
      else map.setView(JAPAN, 5);
      const created = map;
      // Google needs a session first; the map, flags and runs show while it loads.
      void chooseBasemaps({ key: GOOGLE_KEY, lang, layers: Boolean(layerNames), fetchFn: (u, init) => fetch(u, init) }).then((maps) => {
        if (cancelled) return;
        const tiles = (b: Basemap) =>
          L.tileLayer(b.url, {
            attribution: b.attribution,
            maxZoom: b.maxZoom,
            ...(b.subdomains ? { subdomains: b.subdomains } : {}),
            ...(b.minNativeZoom !== undefined ? { minNativeZoom: b.minNativeZoom } : {}),
            ...(b.maxNativeZoom !== undefined ? { maxNativeZoom: b.maxNativeZoom } : {}),
          });
        const standard = tiles(maps.standard).addTo(created);
        standard.bringToBack();
        const terrain = maps.terrain ? tiles(maps.terrain) : null;
        const photo = maps.photo ? tiles(maps.photo) : null;
        if (layerNames && terrain && photo) {
          L.control.layers(
            { [layerNames.standard]: standard, [layerNames.photo]: photo, [layerNames.terrain]: terrain },
            {},
            { position: 'topright' },
          ).addTo(created);
        }
        const google = maps.standard.google;
        if (google) {
          created.getContainer().classList.add('map--google');
          trackGoogleCredit(created, google, () => created.hasLayer(standard) || Boolean(terrain && created.hasLayer(terrain)));
        }
      });
      const snowMap = pistes
        ? L.tileLayer(MAP_TILES.pistes.url, { attribution: MAP_TILES.pistes.attribution, maxZoom: MAP_TILES.pistes.maxZoom }).addTo(map)
        : null;
      // Smaller flags when zoomed out, so a whole region's resorts don't pile up.
      const sizeFlags = () => {
        const z = created.getZoom();
        created.getContainer().dataset.flags = z < 7 ? 'small' : z < 9 ? 'medium' : 'large';
      };
      created.on('zoomend', sizeFlags);
      sizeFlags();
      setLocked(lock);
      setReady({ L, map, layer: L.layerGroup().addTo(map), pisteLayer: L.layerGroup().addTo(map), snowMap });
    });
    return () => {
      cancelled = true;
      // Stop any zoom animation first: Leaflet errors if one ends after the map is gone.
      map?.stop();
      map?.remove();
      setReady(null);
    };
  }, [pistes, center?.[0], center?.[1], zoom, boundsKey, lang]);

  useEffect(() => {
    if (!ready || !box.current) return;
    const { L, map, layer } = ready;
    layer.clearLayers();
    for (const marker of markers) {
      const icon = L.divIcon({
        html: flagHtml(marker.status),
        className: `flag-marker flag-marker--${marker.status}`,
        iconSize: [30, 38],
        iconAnchor: [7, 35],
        popupAnchor: [8, -32],
        tooltipAnchor: [16, -22],
      });
      L.marker([marker.lat, marker.lon], {
        icon,
        title: `${marker.title} · ${marker.statusLabel}`,
        // Open resorts stand in front of closed ones where flags overlap.
        zIndexOffset: (SNOW_STATUSES.length - (STATUS_RANK[marker.status] ?? 0)) * 100,
        riseOnHover: true,
      })
        .bindPopup(() => popupContent(marker), { className: 'map-popup-wrap', minWidth: 180 })
        .addTo(layer);
    }
    if (!center && !bounds) {
      if (markers.length > 1) map.fitBounds(L.latLngBounds(markers.map((x) => [x.lat, x.lon])), { padding: [24, 24], maxZoom: 9 });
      else if (markers[0]) map.setView([markers[0].lat, markers[0].lon], 10);
    }
  }, [ready, markers]);

  // Runs and lifts from OpenStreetMap, replacing the raster overlay when present.
  useEffect(() => {
    if (!ready) return;
    const { L, map, pisteLayer, snowMap } = ready;
    pisteLayer.clearLayers();
    if (!pisteData) {
      if (snowMap && !map.hasLayer(snowMap)) snowMap.addTo(map);
      return;
    }
    if (snowMap) map.removeLayer(snowMap);
    for (const run of pisteData.runs) {
      L.polyline(run.line, { ...RUN_STYLE[run.difficulty], lineCap: 'round', opacity: 0.9 })
        .bindTooltip(runLabel ? runLabel(run) : (run.name ?? ''), { sticky: true })
        .addTo(pisteLayer);
    }
    for (const lift of pisteData.lifts) {
      L.polyline(lift.line, { ...LIFT_STYLE, opacity: 0.95 })
        .bindTooltip(liftLabel ? liftLabel(lift) : (lift.name ?? ''), { sticky: true })
        .addTo(pisteLayer);
    }
    const b = pisteBounds(pisteData);
    if (b) map.fitBounds(b, { padding: [20, 20], maxZoom: 16 });
  }, [ready, pisteData]);

  useEffect(() => {
    if (!ready || center || !bounds) return;
    const { L, map } = ready;
    if (fitToMarkers && markers.length > 1) {
      map.fitBounds(L.latLngBounds(markers.map((x) => [x.lat, x.lon])), { padding: [24, 24], maxZoom: 11, animate: false });
    } else if (fitToMarkers && markers[0]) {
      map.setView([markers[0].lat, markers[0].lon], 11, { animate: false });
    } else {
      map.fitBounds(bounds, { animate: false });
    }
    // Re-applied only on a new view request, not on every marker change.
  }, [ready, viewKey, fitToMarkers]);

  const unlock = () => {
    ready?.map.dragging.enable();
    setLocked(false);
  };

  return (
    <div class="map-wrap">
      <div ref={box} class={className ? `map ${className}` : 'map'} role="region" aria-label={label} />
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
