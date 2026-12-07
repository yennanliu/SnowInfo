import { daysBetween } from '../date';
import type { Conditions, Resort, StatusOverride, StatusResult } from '../types';

export const THRESHOLDS = {
  /** Snow depth needed to call a resort open or ready to open, in cm. */
  openDepthCm: 30,
  /** Snow depth that counts as "snowing / base building", in cm. */
  baseDepthCm: 5,
  /** Fresh snow over 7 days that counts as "snowing", in cm. */
  snowfall7dCm: 10,
  /** Days before planned opening that "ready to open" applies. */
  readyWindowDays: 14,
  /** Days before planned opening that "no snow yet" applies. */
  noSnowWindowDays: 45,
  /** An override older than this is ignored. */
  overrideMaxAgeDays: 7,
};
export type Thresholds = typeof THRESHOLDS;


/** Today's date (YYYY-MM-DD) in Japan Standard Time (UTC+9, no DST). */
export function todayInJapan(now: Date): string {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

const WINTER_MONTHS = new Set([11, 12, 1, 2, 3, 4]);

/**
 * The snow status shown for a resort. Rules are checked top to bottom;
 * see doc/design-doc.en.md "Status rules".
 */
export function computeStatus(
  resort: Pick<Resort, 'availability' | 'season'>,
  conditions: Conditions | null,
  override: StatusOverride | null,
  today: string,
  t: Thresholds = THRESHOLDS,
): StatusResult {
  const overrideAge = override ? daysBetween(override.updatedAt, today) : Number.NaN;
  // A future-dated override is a mistake, not a standing official status.
  if (override && overrideAge >= 0 && overrideAge < t.overrideMaxAgeDays) {
    return { status: override.status, source: 'official', ...(override.note ? { note: override.note } : {}) };
  }
  const estimated = (status: StatusResult['status']): StatusResult => ({ status, source: 'estimated' });

  if (resort.availability === 'not_operating') return estimated('off_season');

  const snowy = (c: Conditions) => c.snowDepthCm >= t.baseDepthCm || c.snowfall7dCm >= t.snowfall7dCm;

  const season = resort.season;
  if (!season) {
    if (!conditions) return estimated('off_season');
    if (snowy(conditions)) return estimated('base_building');
    return estimated(WINTER_MONTHS.has(Number(today.slice(5, 7))) ? 'no_snow' : 'off_season');
  }

  if (today > season.plannedClose) return estimated('season_ended');
  const inSeason = today >= season.plannedOpen;
  const daysToOpen = daysBetween(today, season.plannedOpen);

  if (!conditions) {
    if (inSeason) return estimated('open');
    if (daysToOpen <= t.readyWindowDays) return estimated('ready_to_open');
    return estimated('off_season');
  }

  const deep = conditions.snowDepthCm >= t.openDepthCm;
  if (inSeason && deep) return estimated('open');
  if (!inSeason && daysToOpen <= t.readyWindowDays && deep) return estimated('ready_to_open');
  if (snowy(conditions)) return estimated('base_building');
  if (inSeason || daysToOpen <= t.noSnowWindowDays) return estimated('no_snow');
  return estimated('off_season');
}
