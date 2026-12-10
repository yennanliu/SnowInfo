import type { ResortAlert } from '../data/alerts';
import { formatFullDate, formatUpdated, t, type Lang } from '../i18n';

export function alertLabel(a: ResortAlert, lang: Lang): string {
  if (a.kind === 'closed' || a.kind === 'partly_closed') return t(lang, `alert.${a.kind}`);
  return t(lang, `alert.${a.kind}.${a.level}`);
}

/** Red for special warnings and closures, amber for the rest. */
export const alertTone = (a: ResortAlert) => (a.level === 'special' || a.kind === 'closed' ? 'severe' : 'warn');

/** One line on a resort card: the most serious alert, and how many more. */
export function AlertStrip({ alerts, lang }: { alerts: ResortAlert[]; lang: Lang }) {
  const top = alerts[0];
  if (!top) return null;
  return (
    <p class={`alert-strip alert--${alertTone(top)}`}>
      <span aria-hidden="true">⚠</span>
      <span>{alertLabel(top, lang)}</span>
      {alerts.length > 1 && <span class="alert-strip__more">{t(lang, 'alert.more', { n: alerts.length - 1 })}</span>}
    </p>
  );
}

/** The resort page: every alert, with where it comes from and since when. */
export function AlertPanel({ alerts, lang }: { alerts: ResortAlert[]; lang: Lang }) {
  if (!alerts.length) return null;
  const fromJma = alerts.some((a) => a.source === 'jma');
  return (
    <section class={`alert-panel alert--${alertTone(alerts[0]!)}`} role="alert" aria-label={t(lang, 'alert.title')}>
      <ul class="alert-panel__list">
        {alerts.map((a, i) => (
          <li key={i} class={`alert-panel__item alert--${alertTone(a)}`}>
            <strong><span aria-hidden="true">⚠ </span>{alertLabel(a, lang)}</strong>
            {a.note && <span class="alert-panel__note">{lang === 'en' ? a.note.en : a.note.zhTW}</span>}
            <span class="alert-panel__meta">
              {a.source === 'jma'
                ? t(lang, 'alert.since.jma', { time: formatUpdated(lang, a.since) })
                : t(lang, 'alert.since.official', { date: formatFullDate(lang, a.since) })}
              {' · '}
              <a href={a.sourceUrl} target="_blank" rel="noopener">
                {t(lang, `alert.source.${a.source}`)} <span aria-hidden="true">↗</span>
              </a>
            </span>
          </li>
        ))}
      </ul>
      {fromJma && <p class="alert-panel__hint">{t(lang, 'alert.jmaNote')}</p>}
    </section>
  );
}
