/**
 * The season at a glance, in words first: when the resort plans to open and
 * when the snow is usually deep enough, how long the season lasts, and this
 * season's snowfall against the same date in the last three.
 */
import { daysBetween } from '../date';
import { seasonStartYear } from '../data/outlook';
import { summarize, type SeasonHistory, type SeasonSummary as Summary } from '../data/seasonHistory';
import { THRESHOLDS } from '../data/status';
import { formatDateFor, t, type Lang } from '../i18n';
import type { Resort } from '../types';
import { cm } from './chartKit';
import { seasonLabel } from './WinterChart';

/** "Opens in 12 days", "Closes tomorrow"…; null when there are no dates, the resort isn't operating or the season is over. */
export function countdown(resort: Pick<Resort, 'season' | 'availability'>, today: string, lang: Lang): string | null {
  const s = resort.season;
  if (!s || resort.availability === 'not_operating' || today > s.plannedClose) return null;
  if (today < s.plannedOpen) {
    const n = daysBetween(today, s.plannedOpen);
    return n === 1 ? t(lang, 'detail.opensTomorrow') : t(lang, 'detail.opensIn', { n });
  }
  if (today === s.plannedOpen) return t(lang, 'detail.opensToday');
  const n = daysBetween(today, s.plannedClose);
  if (n === 0) return t(lang, 'detail.closesToday');
  return n === 1 ? t(lang, 'detail.closesTomorrow') : t(lang, 'detail.closesIn', { n });
}

const pctOf = (v: number, of: number | null) => (of ? Math.round((v / of) * 100) : null);

/** The summary as a few plain sentences. */
export function headline(s: Summary, resort: Pick<Resort, 'season' | 'availability'>, today: string, lang: Lang): string {
  const parts: string[] = [];
  const d = (date: string) => formatDateFor(lang, date);
  const p = resort.availability === 'not_operating' ? null : s.planned;
  if (p && today < p.plannedOpen) {
    parts.push(t(lang, p.approximate ? 'summary.plannedAround' : 'summary.planned', { date: d(p.plannedOpen), n: p.daysToOpen }));
  } else if (p && today <= p.plannedClose) {
    parts.push(t(lang, 'summary.underway', { date: d(p.plannedClose) }));
  }
  if (s.deepFrom) parts.push(t(lang, 'summary.deepSince', { date: d(s.deepFrom), cm: THRESHOLDS.openDepthCm }));
  else if (s.usualDeepFrom) parts.push(t(lang, 'summary.usualDeep', { date: d(s.usualDeepFrom), cm: THRESHOLDS.openDepthCm, n: s.past.length }));
  const pct = s.toDateCm === null ? null : pctOf(s.toDateCm, s.pastToDateCm);
  if (pct !== null) parts.push(t(lang, pct >= 115 ? 'summary.snowAbove' : pct <= 85 ? 'summary.snowBelow' : 'summary.snowNear', { pct, n: s.past.length }));
  return parts.join(' ');
}

interface Props {
  history: SeasonHistory;
  resort: Pick<Resort, 'season' | 'availability'>;
  today: string;
  lang: Lang;
}

export function SeasonSummary({ history, resort, today, lang }: Props) {
  const s = summarize(history, resort.season, seasonStartYear(today), today);
  const d = (date: string) => formatDateFor(lang, date);
  const planned = resort.availability === 'not_operating' ? null : s.planned;
  const n = s.past.length;
  const pct = s.toDateCm === null ? null : pctOf(s.toDateCm, s.pastToDateCm);
  const avgTotal = n ? s.past.reduce((a, p) => a + p.totalCm, 0) / n : null;
  const text = headline(s, resort, today, lang);
  return (
    <div class="summary">
      <h3 class="panel__sub">{t(lang, 'summary.title')}</h3>
      {text && <p class="summary__lead">{text}</p>}
      <dl class="compare-row">
        <div class="compare">
          <dt class="compare__label">{t(lang, 'summary.opening')}</dt>
          <dd class="compare__value">
            {planned ? `${planned.approximate ? t(lang, 'summary.around') : ''}${d(planned.plannedOpen)}` : '—'}
          </dd>
          <dd class="compare__normal">{(planned && countdown(resort, today, lang)) ?? t(lang, planned ? 'summary.plannedLabel' : 'summary.noDates')}</dd>
          {(s.deepFrom || s.usualDeepFrom) && (
            <dd class="compare__normal">
              {s.deepFrom
                ? t(lang, 'summary.deepSinceShort', { date: d(s.deepFrom) })
                : t(lang, 'summary.usualDeepShort', { date: d(s.usualDeepFrom!), cm: THRESHOLDS.openDepthCm })}
            </dd>
          )}
          {s.past.some((p) => p.deepFrom) && (
            <dd class="summary__years">
              {s.past.map((p) => `${seasonLabel(p.startYear)}: ${p.deepFrom ? d(p.deepFrom) : '—'}`).join(' · ')}
            </dd>
          )}
        </div>
        <div class="compare">
          <dt class="compare__label">{t(lang, 'summary.length')}</dt>
          <dd class="compare__value">{planned ? t(lang, 'summary.days', { n: planned.days }) : s.avgDeepDays !== null ? t(lang, 'summary.days', { n: s.avgDeepDays }) : '—'}</dd>
          <dd class="compare__normal">
            {planned ? t(lang, 'summary.plannedRange', { from: d(planned.plannedOpen), to: d(planned.plannedClose) }) : t(lang, 'summary.noDates')}
          </dd>
          {s.avgDeepDays !== null && (
            <dd class="compare__normal">{t(lang, 'summary.deepDays', { n: s.avgDeepDays, cm: THRESHOLDS.openDepthCm, seasons: n })}</dd>
          )}
          {s.past.some((p) => p.deepDays !== null) && (
            <dd class="summary__years">
              {s.past.map((p) => `${seasonLabel(p.startYear)}: ${p.deepDays ?? '—'}`).join(' · ')}
            </dd>
          )}
        </div>
        <div class="compare">
          <dt class="compare__label">{t(lang, s.toDateCm === null ? 'summary.winterTotal' : 'summary.sinceNov')}</dt>
          <dd class="compare__value">{s.toDateCm !== null ? `${cm(s.toDateCm)} cm` : avgTotal !== null ? `${cm(avgTotal)} cm` : '—'}</dd>
          <dd class="compare__normal">
            {s.toDateCm !== null && s.pastToDateCm !== null
              ? t(lang, 'summary.sameDate', { n: cm(s.pastToDateCm), seasons: n })
              : t(lang, 'summary.avgOf', { seasons: n })}
            {pct !== null && (
              <span class={`compare__tag compare__tag--${pct >= 115 ? 'above' : pct <= 85 ? 'below' : 'near'}`}>
                {`${pct >= 115 ? '▲' : pct <= 85 ? '▼' : '≈'} ${pct}%`}
              </span>
            )}
          </dd>
          {n > 0 && (
            <dd class="summary__years">
              {s.past.map((p) => `${seasonLabel(p.startYear)}: ${cm(s.toDateCm === null ? p.totalCm : p.toDateCm)} cm`).join(' · ')}
            </dd>
          )}
        </div>
      </dl>
      <p class="muted summary__note">{t(lang, 'summary.note', { cm: THRESHOLDS.openDepthCm })}</p>
    </div>
  );
}
