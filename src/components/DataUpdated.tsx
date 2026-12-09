import { formatFullDate, formatUpdated, t, timeAgo, type Lang } from '../i18n';
import type { WeatherState } from '../pages/ResortList';

interface Props {
  weather: WeatherState;
  /** Latest date (YYYY-MM-DD) the resort list was checked against official sites. */
  resortsChecked: string | null;
  /** Date this resort's official details were checked, on a resort page. */
  officialChecked?: string | null;
  lang: Lang;
  now?: Date;
  class?: string;
}

/** When each kind of data was last updated: shown on every page and on each resort. */
export function DataUpdated({ weather, resortsChecked, officialChecked, lang, now = new Date(), class: className }: Props) {
  const fresh = weather.status === 'ready' && now.getTime() - new Date(weather.fetchedAt).getTime() < 6 * 3600_000;
  return (
    <section class={className ? `updated ${className}` : 'updated'} aria-label={t(lang, 'updated.title')}>
      <p class="updated__title">
        <span class={`updated__pulse${fresh ? ' updated__pulse--live' : ''}`} aria-hidden="true" />
        {t(lang, 'updated.title')}
      </p>
      <dl class="updated__list">
        <div>
          <dt>{t(lang, 'updated.weather')}</dt>
          <dd>
            {weather.status === 'ready' ? (
              <>
                <time dateTime={weather.fetchedAt}>{formatUpdated(lang, weather.fetchedAt)}</time>
                <span class="updated__ago">{` · ${timeAgo(lang, weather.fetchedAt, now)} · ${t(lang, 'updated.weatherEvery')}`}</span>
              </>
            ) : weather.status === 'loading' ? t(lang, 'updated.loading') : '–'}
          </dd>
        </div>
        {resortsChecked && (
          <div>
            <dt>{t(lang, 'updated.resorts')}</dt>
            <dd><time dateTime={resortsChecked}>{formatFullDate(lang, resortsChecked)}</time></dd>
          </div>
        )}
        {officialChecked && (
          <div>
            <dt>{t(lang, 'updated.official')}</dt>
            <dd><time dateTime={officialChecked}>{formatFullDate(lang, officialChecked)}</time></dd>
          </div>
        )}
      </dl>
    </section>
  );
}
