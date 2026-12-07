import type { ResortView } from '../filters';
import { displayName, t, type Lang } from '../i18n';
import { resortHref } from '../router';
import type { SnowStatus } from '../types';

export const MAP_TILES = {
  base: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 18,
  },
  terrain: {
    url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: 'Map data &copy; OpenStreetMap contributors, SRTM | Style &copy; <a href="https://opentopomap.org/">OpenTopoMap</a> (CC-BY-SA)',
    maxZoom: 17,
  },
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
}

export function markersFor(views: ResortView[], lang: Lang): MarkerData[] {
  return views.map(({ resort, status }) => {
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
    };
  });
}
