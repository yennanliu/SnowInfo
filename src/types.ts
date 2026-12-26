import type { ResortProfile } from './data/profile';

export const REGIONS = [
  'hokkaido', 'tohoku', 'kanto', 'chubu', 'kansai', 'chugoku', 'shikoku', 'kyushu',
] as const;
export type Region = (typeof REGIONS)[number];

export const SEASON_AVAILABILITY = ['planned', 'unconfirmed', 'not_operating'] as const;
/** Whether the resort plans to operate this season, per the source list. */
export type SeasonAvailability = (typeof SEASON_AVAILABILITY)[number];

export const LIST_SOURCES = ['navitime', 'snowjapan-hokkaido', 'japan-main'] as const;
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
  /** Metres; either may be unknown. */
  elevation?: { base?: number; top?: number };
  stats?: { runs?: number; lifts?: number; longestRunKm?: number };
  /** Official pages the intro, elevation and stats come from. */
  factsSource?: string[];
  trailMap?: { imageUrl?: string; pdfUrl?: string; officialPage: string };
  /** Level fit and features, worked out at build time from the course lists; absent without course data. */
  profile?: ResortProfile;
  /** The resort has a ski graph, so its trail map page has the route planner. Set at build time; Hokkaido only. */
  hasRoutes?: true;
  /** How many recommended routes it has, when it has any. */
  recommendedRoutes?: number;
}

/** Weather-model conditions at the resort's coordinates (Open-Meteo). */
/** One day of snowfall. `today` and `forecast` days are model forecasts, at least in part. */
export interface DailySnow {
  /** YYYY-MM-DD in Japan time. */
  date: string;
  cm: number;
  kind: 'past' | 'today' | 'forecast';
}

/** Weather at one height on the slopes: the lowest or highest lift station. */
export interface LevelConditions {
  /** Height the model was asked for, in metres. */
  elevationM: number;
  snowDepthCm: number;
  snowfall7dCm: number;
  forecast3dCm: number;
  tempC: number;
}

export interface Conditions {
  /** Estimated snow depth now, in cm. */
  snowDepthCm: number;
  /** Snowfall over the last 7 full days, in cm. */
  snowfall7dCm: number;
  /** Forecast snowfall for the next 3 days after today, in cm. */
  forecast3dCm: number;
  /** Daily snowfall: 7 past days, today, then 3 forecast days. */
  daily: DailySnow[];
  /** Temperature now, in °C. */
  tempC: number;
  /** ISO timestamp of when the data was fetched. */
  fetchedAt: string;
  /** At the base and summit lift stations, for resorts with enough vertical (saved by the weather job). */
  base?: LevelConditions;
  summit?: LevelConditions;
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
