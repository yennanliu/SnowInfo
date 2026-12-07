import type { Resort } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-05" -> "Dec 5". Parsed from the string so time zones cannot shift the day. */
export function formatDate(isoDate: string): string {
  const [, m, d] = isoDate.split('-').map(Number);
  return `${MONTHS[(m ?? 1) - 1]} ${d}`;
}

export function seasonSummary(resort: Pick<Resort, 'availability' | 'season'>): string {
  if (resort.availability === 'not_operating') return 'Not operating this season';
  if (!resort.season) return 'Season dates unconfirmed';
  const t = resort.season.approximate ? '~' : '';
  return `${t}${formatDate(resort.season.plannedOpen)} – ${t}${formatDate(resort.season.plannedClose)}`;
}
