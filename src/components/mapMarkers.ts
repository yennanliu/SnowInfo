import type { ResortView } from '../filters';
import { displayName, t, type Lang } from '../i18n';
import { resortHref } from '../router';
import { SNOW_STATUSES, type SnowStatus } from '../types';

export const MAP_TILES = {
  pistes: {
    url: 'https://tiles.opensnowmap.org/pistes/{z}/{x}/{y}.png',
    attribution: 'Pistes &copy; <a href="https://www.opensnowmap.org/">OpenSnowMap</a> (ODbL)',
    maxZoom: 18,
  },
} as const;

/** Japan's main islands, Kyushu to Hokkaido, so the map opens centred on Japan. */
export const JAPAN_BOUNDS: [[number, number], [number, number]] = [[31.0, 129.6], [45.5, 145.8]];

export const markerColorVar = (status: SnowStatus) => `var(--st-${status})`;

export interface MarkerData {
  id: string;
  lat: number;
  lon: number;
  status: SnowStatus;
  title: string;
  subtitle: string;
  href: string;
  statusLabel: string;
  /** "Snow ~85 cm", or '' when there is no weather yet. */
  snow: string;
  linkLabel: string;
}

/** A pennant on a pole in the status colour; the pole's foot marks the resort. */
export function flagHtml(status: SnowStatus): string {
  const color = markerColorVar(status);
  return (
    '<svg class="flag" viewBox="0 0 30 38" width="30" height="38" aria-hidden="true">' +
    '<ellipse cx="7" cy="35.5" rx="5" ry="1.8" class="flag__shadow"/>' +
    '<path d="M7 35V4" class="flag__pole"/>' +
    `<path d="M7.5 4c5-2.6 9 1.6 15.5-.6l3 .4-3.2 6.2 3.2 6.4c-6.5 2.2-10.5-2-15.5.6z" class="flag__cloth" style="fill:${color}"/>` +
    '<circle cx="7" cy="3.6" r="2" class="flag__knob"/>' +
    '</svg>'
  );
}

export function markersFor(views: ResortView[], lang: Lang): MarkerData[] {
  return views.map(({ resort, status, conditions }) => {
    const name = displayName(resort, lang);
    return {
      id: resort.id,
      lat: resort.location.lat,
      lon: resort.location.lon,
      status: status.status,
      title: name.primary,
      subtitle: name.secondary,
      href: resortHref(resort.id),
      statusLabel: t(lang, `status.${status.status}`),
      snow: conditions ? t(lang, 'snow.depth', { n: conditions.snowDepthCm }) : '',
      linkLabel: t(lang, 'map.viewResort'),
    };
  });
}

/** Legend for the flag colours, listing only the statuses on the map. */
export function statusLegend(markers: MarkerData[], lang: Lang): { title: string; items: { status: SnowStatus; label: string }[] } {
  const present = new Set(markers.map((m) => m.status));
  const items = SNOW_STATUSES.filter((s) => present.has(s)).map((s) => ({ status: s, label: t(lang, `status.${s}`) }));
  return { title: t(lang, 'map.legend'), items };
}
