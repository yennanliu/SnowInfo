export const REGIONS = [
  'hokkaido', 'tohoku', 'kanto', 'chubu', 'kansai', 'chugoku', 'shikoku', 'kyushu',
] as const;
export type Region = (typeof REGIONS)[number];

export const SEASON_AVAILABILITY = ['planned', 'unconfirmed', 'not_operating'] as const;
/** Whether the resort plans to operate this season, per the source list. */
export type SeasonAvailability = (typeof SEASON_AVAILABILITY)[number];

export const LIST_SOURCES = ['navitime', 'snowjapan-hokkaido'] as const;
export type ListSource = (typeof LIST_SOURCES)[number];

export interface Season {
  /** ISO date (YYYY-MM-DD). */
  plannedOpen: string;
  /** ISO date (YYYY-MM-DD). */
  plannedClose: string;
  /** True when the source gave "early/mid/late <month>" instead of an exact day. */
  approximate: boolean;
}

export interface Resort {
  id: string;
  name: { ja: string; en: string; zhTW?: string };
  region: Region;
  prefecture: string;
  municipality: { en: string; ja: string };
  location: { lat: number; lon: number };
  availability: SeasonAvailability;
  /** Null when the source gives no usable dates ("Unconfirmed"). */
  season: Season | null;
  /** The season text exactly as the source states it. */
  seasonNote: string;
  listedOn: ListSource[];
  links: { navitime?: string; snowjapan?: string; official?: string };
  notes?: string;
  checkedAt: string;
  /** Filled from official sites in data batches A and B; absent until then. */
  intro?: { en: string; zhTW: string };
  elevation?: { base: number; top: number };
  stats?: { runs: number; lifts: number; longestRunKm?: number };
  trailMap?: { imageUrl?: string; pdfUrl?: string; officialPage: string };
}

/** Weather-model conditions at the resort's coordinates (Open-Meteo). */
export interface Conditions {
  /** Estimated snow depth now, in cm. */
  snowDepthCm: number;
  /** Snowfall over the last 7 full days, in cm. */
  snowfall7dCm: number;
  /** Temperature now, in °C. */
  tempC: number;
  /** ISO timestamp of when the data was fetched. */
  fetchedAt: string;
}

export const SNOW_STATUSES = [
  'open', 'ready_to_open', 'base_building', 'no_snow', 'season_ended', 'off_season',
] as const;
export type SnowStatus = (typeof SNOW_STATUSES)[number];

/** A status confirmed by hand from official resort news. */
export interface StatusOverride {
  resortId: string;
  status: SnowStatus;
  note?: { en: string; zhTW: string };
  sourceUrl: string;
  /** ISO date (YYYY-MM-DD). */
  updatedAt: string;
}

export interface StatusResult {
  status: SnowStatus;
  source: 'official' | 'estimated';
  note?: { en: string; zhTW: string };
}
