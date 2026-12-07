import type { ResortView } from '../filters';
import { seasonSummary } from '../format';
import { displayName, placeName, t, type Lang } from '../i18n';
import { resortHref } from '../router';
import { SnowDepthMeter } from './SnowDepthMeter';
import { StatusBadge } from './StatusBadge';

export function ResortCard({ view, lang }: { view: ResortView; lang: Lang }) {
  const { resort, status, conditions } = view;
  const name = displayName(resort, lang);
  return (
    <article class={`card st--${status.status}`}>
      <h2 class="card__name">
        <a href={resortHref(resort.id)}>{name.primary}</a>
      </h2>
      <p class="card__secondary" lang={lang === 'en' ? 'ja' : 'en'}>{name.secondary}</p>
      <p class="card__place">{placeName(resort, lang)}</p>
      <StatusBadge result={status} lang={lang} />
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
    </article>
  );
}
