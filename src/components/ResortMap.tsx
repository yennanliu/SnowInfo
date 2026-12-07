import { useEffect, useRef } from 'preact/hooks';
import type { Map as LeafletMap } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAP_TILES, markerColorVar, type MarkerData } from './mapMarkers';

interface Props {
  markers: MarkerData[];
  /** Show the OpenSnowMap piste overlay (runs and lifts). */
  pistes?: boolean;
  /** Fixed view. Without it the map fits all markers. */
  center?: [number, number];
  zoom?: number;
  label: string;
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

export function ResortMap({ markers, pistes = false, center, zoom = 5, label }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);

  useEffect(() => {
    let cancelled = false;
    void import('leaflet').then((L) => {
      if (cancelled || !el.current) return;
      const m = L.map(el.current, { preferCanvas: true });
      if (center) m.setView(center, zoom);
      else if (markers.length > 1) m.fitBounds(L.latLngBounds(markers.map((x) => [x.lat, x.lon])), { padding: [24, 24], maxZoom: 9 });
      else if (markers[0]) m.setView([markers[0].lat, markers[0].lon], 10);
      else m.setView(JAPAN, 5);
      L.tileLayer(MAP_TILES.base.url, { attribution: MAP_TILES.base.attribution, maxZoom: MAP_TILES.base.maxZoom }).addTo(m);
      if (pistes) {
        L.tileLayer(MAP_TILES.pistes.url, { attribution: MAP_TILES.pistes.attribution, maxZoom: MAP_TILES.pistes.maxZoom }).addTo(m);
      }
      const styles = getComputedStyle(el.current);
      for (const marker of markers) {
        const cssVar = markerColorVar(marker.status).slice(4, -1); // "--st-open"
        const color = styles.getPropertyValue(cssVar).trim() || '#2563eb';
        L.circleMarker([marker.lat, marker.lon], {
          radius: 6, color: '#ffffff', weight: 1.5, fillColor: color, fillOpacity: 0.95,
        })
          .bindTooltip(marker.title)
          .bindPopup(() => popupContent(marker))
          .addTo(m);
      }
      map.current = m;
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, [markers, pistes, center?.[0], center?.[1], zoom]);

  return <div ref={el} class="map" role="region" aria-label={label} />;
}
