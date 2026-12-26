import type { ResortView } from '../filters';
import { displayName, placeName, t, type Lang } from '../i18n';
import { trailMapHref } from '../router';

/** How many resorts the strip shows. */
export const STRIP_SIZE = 8;

/** The resorts to feature: those with the most recommended routes, larger route counts first, then by name. */
export function featuredRoutes(views: ResortView[]): ResortView[] {
  return views
    .filter((v) => v.resort.hasRoutes && (v.resort.recommendedRoutes ?? 0) > 0)
    .sort((a, b) => (b.resort.recommendedRoutes ?? 0) - (a.resort.recommendedRoutes ?? 0) || a.resort.name.en.localeCompare(b.resort.name.en))
    .slice(0, STRIP_SIZE);
}

interface Props {
  views: ResortView[];
  lang: Lang;
  /** Shows every resort with a route planner in the list below. */
  onShowAll: () => void;
}

/** A strip at the top of the resort list: resorts whose trail map has the route planner and recommended routes. */
export function RouteStrip({ views, lang, onShowAll }: Props) {
  const featured = featuredRoutes(views);
  if (!featured.length) return null;
  const total = views.filter((v) => v.resort.hasRoutes).length;
  return (
    <section class="route-strip" aria-labelledby="route-strip-title">
      <div class="route-strip__head">
        <h2 id="route-strip-title">{t(lang, 'strip.title')}</h2>
        <p class="muted">{t(lang, 'strip.lead', { n: total })}</p>
      </div>
      <ul class="route-strip__list">
        {featured.map(({ resort }) => (
          <li key={resort.id}>
            <a class="route-strip__item" href={trailMapHref(resort.id)}>
              <span class="route-strip__name">{displayName(resort, lang).primary}</span>
              <span class="route-strip__place">{placeName(resort, lang)}</span>
              <span class="route-strip__n">{t(lang, 'strip.routes', { n: resort.recommendedRoutes ?? 0 })}</span>
            </a>
          </li>
        ))}
      </ul>
      <button type="button" class="link-button" onClick={onShowAll}>{t(lang, 'strip.all', { n: total })}</button>
    </section>
  );
}
