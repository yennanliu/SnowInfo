import { formatDateFor, t, type Lang } from './i18n';
import type { Resort } from './types';

export function seasonSummary(resort: Pick<Resort, 'availability' | 'season'>, lang: Lang): string {
  if (resort.availability === 'not_operating') return t(lang, 'season.notOperating');
  if (!resort.season) return t(lang, 'season.unconfirmed');
  const tilde = resort.season.approximate ? '~' : '';
  const open = formatDateFor(lang, resort.season.plannedOpen);
  const close = formatDateFor(lang, resort.season.plannedClose);
  return `${tilde}${open} – ${tilde}${close}`;
}
