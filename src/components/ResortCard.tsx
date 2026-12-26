import type { ResortView } from '../filters';
import { seasonSummary } from '../format';
import { displayName, placeName, t, type Lang } from '../i18n';
import { resortHref, trailMapHref } from '../router';
import { AlertStrip, alertTone } from './AlertBanner';
import { CompareButton } from './CompareButton';
import { SnowDepthMeter } from './SnowDepthMeter';
import { StatusBadge } from './StatusBadge';

/** `level` 3 puts the name under a section heading, as on the landing page. */
export function ResortCard({ view, lang, level = 2 }: { view: ResortView; lang: Lang; level?: 2 | 3 }) {
  const Heading = level === 3 ? 'h3' : 'h2';
  const { resort, status, conditions, alerts } = view;
  const name = displayName(resort, lang);
  return (
    <article class={`card st--${status.status}${alerts?.[0] ? ` card--alert alert--${alertTone(alerts[0])}` : ''}`}>
      <Heading class="card__name">
        <a href={resortHref(resort.id)}>{name.primary}</a>
      </Heading>
      <p class="card__secondary" lang={lang === 'en' ? 'ja' : 'en'}>{name.secondary}</p>
      <p class="card__place">{placeName(resort, lang)}</p>
      <StatusBadge result={status} lang={lang} />
      {alerts && alerts.length > 0 && <AlertStrip alerts={alerts} lang={lang} />}
      {status.note && <p class="card__note">{lang === 'en' ? status.note.en : status.note.zhTW}</p>}
      {conditions && (
        <p class="card__snow">
          <span>{t(lang, 'snow.depth', { n: conditions.snowDepthCm })}</span>
          {conditions.snowfall7dCm > 0 && (
            <span class="muted">{t(lang, 'snow.fresh', { n: conditions.snowfall7dCm })}</span>
          )}
        </p>
      )}
      {conditions && <SnowDepthMeter depthCm={conditions.snowDepthCm} lang={lang} compact />}
      <p class="card__season">{seasonSummary(resort, lang)}</p>
      {resort.hasRoutes && (
        <a class="card__routes" href={trailMapHref(resort.id)} title={t(lang, 'filters.routesHint')}>
          {t(lang, 'card.routes')}
          {resort.recommendedRoutes ? ' ' : null}
          {resort.recommendedRoutes ? <span class="card__routes-n">{t(lang, 'card.routesN', { n: resort.recommendedRoutes })}</span> : null}
        </a>
      )}
      <CompareButton id={resort.id} name={name.primary} lang={lang} />
    </article>
  );
}
