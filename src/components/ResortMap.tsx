import { useEffect, useRef, useState } from 'preact/hooks';
import type { LayerGroup, Map as LeafletMap, TileLayer } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LIFT_STYLE, pisteBounds, RUN_STYLE, type Lift, type PisteData, type Run } from '../data/pistes';
import { MAP_TILES, markerColorVar, type MarkerData } from './mapMarkers';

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
  layerNames?: { standard: string; terrain: string };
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
  class?: string;
}

/** Japan, roughly centred so Hokkaido to Kyushu fits. */
const JAPAN: [number, number] = [38.5, 138.5];

function popupContent(m: MarkerData): HTMLElement {
  // Built with DOM APIs so resort names are never parsed as HTML.
  const root = document.createElement('div');
  const link = document.createElement('a');
  link.href = m.href;
  link.textContent = m.title;
  link.className = 'map-popup__title';
  const sub = document.createElement('div');
  sub.textContent = m.subtitle;
  const status = document.createElement('div');
  status.textContent = m.statusLabel;
  status.className = 'map-popup__status';
  root.append(link, sub, status);
  return root;
}

const isTouch = () => typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

export function ResortMap({
  markers, pistes = false, pisteData = null, runLabel, liftLabel, layerNames, tapToMove,
  center, zoom = 5, bounds, fitToMarkers = false, viewKey = '', label, class: className,
}: Props) {
  const el = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState<{ L: Leaflet; map: LeafletMap; layer: LayerGroup; pisteLayer: LayerGroup; snowMap: TileLayer | null } | null>(null);
  const [locked, setLocked] = useState(false);
  const boundsKey = bounds ? bounds.flat().join(',') : '';

  // Create the map once per view setting; markers and runs are updated separately below.
  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | null = null;
    void import('leaflet').then((L) => {
      if (cancelled || !el.current) return;
      const lock = Boolean(tapToMove) && isTouch();
      // Quarter zoom steps let all of Japan fill the map instead of snapping to a wider view.
      map = L.map(el.current, { preferCanvas: true, dragging: !lock, tapHold: false, zoomSnap: 0.25 });
      if (center) map.setView(center, zoom);
      else if (bounds) map.fitBounds(bounds);
      else map.setView(JAPAN, 5);
      const standard = L.tileLayer(MAP_TILES.base.url, { attribution: MAP_TILES.base.attribution, maxZoom: MAP_TILES.base.maxZoom }).addTo(map);
      if (layerNames) {
        const terrain = L.tileLayer(MAP_TILES.terrain.url, { attribution: MAP_TILES.terrain.attribution, maxZoom: MAP_TILES.terrain.maxZoom });
        L.control.layers({ [layerNames.standard]: standard, [layerNames.terrain]: terrain }, {}, { position: 'topright' }).addTo(map);
      }
      const snowMap = pistes
        ? L.tileLayer(MAP_TILES.pistes.url, { attribution: MAP_TILES.pistes.attribution, maxZoom: MAP_TILES.pistes.maxZoom }).addTo(map)
        : null;
      setLocked(lock);
      setReady({ L, map, layer: L.layerGroup().addTo(map), pisteLayer: L.layerGroup().addTo(map), snowMap });
    });
    return () => {
      cancelled = true;
      map?.remove();
      setReady(null);
    };
  }, [pistes, center?.[0], center?.[1], zoom, boundsKey]);

  useEffect(() => {
    if (!ready || !el.current) return;
    const { L, map, layer } = ready;
    layer.clearLayers();
    const styles = getComputedStyle(el.current);
    for (const marker of markers) {
      const cssVar = markerColorVar(marker.status).slice(4, -1); // "--st-open"
      const color = styles.getPropertyValue(cssVar).trim() || '#2563eb';
      L.circleMarker([marker.lat, marker.lon], {
        radius: 7, color: '#ffffff', weight: 2, fillColor: color, fillOpacity: 0.95,
      })
        .bindTooltip(marker.title)
        .bindPopup(() => popupContent(marker))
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
      map.fitBounds(L.latLngBounds(markers.map((x) => [x.lat, x.lon])), { padding: [24, 24], maxZoom: 11 });
    } else if (fitToMarkers && markers[0]) {
      map.setView([markers[0].lat, markers[0].lon], 11);
    } else {
      map.fitBounds(bounds);
    }
    // Re-applied only on a new view request, not on every marker change.
  }, [ready, viewKey, fitToMarkers]);

  const unlock = () => {
    ready?.map.dragging.enable();
    setLocked(false);
  };

  return (
    <div class="map-wrap">
      <div ref={el} class={className ? `map ${className}` : 'map'} role="region" aria-label={label} />
      {locked && tapToMove && (
        <button type="button" class="map__unlock" onClick={unlock}>
          {tapToMove}
        </button>
      )}
    </div>
  );
}
