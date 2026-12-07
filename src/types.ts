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
}
