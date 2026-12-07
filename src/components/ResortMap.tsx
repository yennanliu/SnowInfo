import { useEffect, useRef, useState } from 'preact/hooks';
import type { LayerGroup, Map as LeafletMap } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAP_TILES, markerColorVar, type MarkerData } from './mapMarkers';

type Leaflet = typeof import('leaflet');
export type Bounds = [[number, number], [number, number]];

interface Props {
  markers: MarkerData[];
  /** Show the OpenSnowMap piste overlay (runs and lifts). */
  pistes?: boolean;
  /** Fixed view. */
  center?: [number, number];
  zoom?: number;
  /** Fixed area to fit, e.g. all of Japan. Without center or bounds the map fits the markers. */
  bounds?: Bounds;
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

export function ResortMap({ markers, pistes = false, center, zoom = 5, bounds, label, class: className }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState<{ L: Leaflet; map: LeafletMap; layer: LayerGroup } | null>(null);
  const boundsKey = bounds ? bounds.flat().join(',') : '';

  // Create the map once per view setting; markers are updated separately below.
  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | null = null;
    void import('leaflet').then((L) => {
      if (cancelled || !el.current) return;
      map = L.map(el.current, { preferCanvas: true });
      if (center) map.setView(center, zoom);
      else if (bounds) map.fitBounds(bounds);
      else map.setView(JAPAN, 5);
      L.tileLayer(MAP_TILES.base.url, { attribution: MAP_TILES.base.attribution, maxZoom: MAP_TILES.base.maxZoom }).addTo(map);
      if (pistes) {
        L.tileLayer(MAP_TILES.pistes.url, { attribution: MAP_TILES.pistes.attribution, maxZoom: MAP_TILES.pistes.maxZoom }).addTo(map);
      }
      setReady({ L, map, layer: L.layerGroup().addTo(map) });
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
        radius: 6, color: '#ffffff', weight: 1.5, fillColor: color, fillOpacity: 0.95,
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

  return <div ref={el} class={className ? `map ${className}` : 'map'} role="region" aria-label={label} />;
}
