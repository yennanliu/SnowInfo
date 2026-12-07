import { formatDateFor, t, type Lang, type MessageKey } from './i18n';
import type { Resort } from './types';

export function seasonSummary(resort: Pick<Resort, 'availability' | 'season'>, lang: Lang): string {
  if (resort.availability === 'not_operating') return t(lang, 'season.notOperating');
  if (!resort.season) return t(lang, 'season.unconfirmed');
  const tilde = resort.season.approximate ? '~' : '';
  const open = formatDateFor(lang, resort.season.plannedOpen);
  const close = formatDateFor(lang, resort.season.plannedClose);
  return `${tilde}${open} – ${tilde}${close}`;
}

const metres = (n: number) => `${n.toLocaleString('en')} m`;

/** The About tiles: only the facts that are known, as [label key, value]. */
export function aboutFacts(resort: Pick<Resort, 'elevation' | 'stats'>): [MessageKey, string][] {
  const facts: [MessageKey, string][] = [];
  const { base, top } = resort.elevation ?? {};
  const { runs, lifts, longestRunKm } = resort.stats ?? {};
  if (base !== undefined) facts.push(['detail.base', metres(base)]);
  if (top !== undefined) facts.push(['detail.summit', metres(top)]);
  if (base !== undefined && top !== undefined) facts.push(['detail.vertical', metres(top - base)]);
  if (runs !== undefined) facts.push(['detail.runs', String(runs)]);
  if (lifts !== undefined) facts.push(['detail.lifts', String(lifts)]);
  if (longestRunKm !== undefined) facts.push(['detail.longest', `${longestRunKm} km`]);
  return facts;
}

/** A source link's label: its host name without "www.". */
export function hostOf(url: string): string {
  return new URL(url).hostname.replace(/^www\./, '');
}
