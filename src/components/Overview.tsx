import { formatFullDate, formatUpdated, t, type Lang } from '../i18n';
import type { WeatherState } from '../pages/ResortList';

/** Raw data: JSON from the site itself, CSVs from the repository. */
export const DATA_LINKS = {
  resortsJson: './data/resorts.json',
  conditionsJson: './data/conditions.json',
  resortCsv: 'https://raw.githubusercontent.com/yennanliu/SnowInfo/main/data/resort-list.csv',
  history: 'https://github.com/yennanliu/SnowInfo/tree/main/data/history',
} as const;

export function DataLinks({ lang }: { lang: Lang }) {
  const items = [
    [DATA_LINKS.resortsJson, t(lang, 'data.resortsJson'), true],
    [DATA_LINKS.conditionsJson, t(lang, 'data.conditionsJson'), true],
    [DATA_LINKS.resortCsv, t(lang, 'data.resortCsv'), false],
    [DATA_LINKS.history, t(lang, 'data.history'), false],
  ] as const;
  return (
    <p class="data-links">
      <span>{t(lang, 'data.download')}</span>
      {items.map(([href, label, local]) => (
        <a key={href} href={href} {...(local ? { download: '' } : { target: '_blank', rel: 'noopener' })}>
          {label}
        </a>
      ))}
    </p>
  );
}

interface Props {
  open: number;
  total: number;
  weather: WeatherState;
  /** Newest resort-list check, YYYY-MM-DD. */
  checked: string | null;
  lang: Lang;
}

/** Top of the list: open resorts out of those in the current area, and how fresh the data is. */
export function Overview({ open, total, weather, checked, lang }: Props) {
  const counted = weather.status !== 'loading';
  const share = counted && total > 0 ? Math.round((open / total) * 100) : 0;
  return (
    <section class="overview" aria-label={t(lang, 'data.title')}>
      <div class="overview__count">
        <p class="overview__line" aria-live="polite">
          <span class="overview__open">{counted ? String(open) : '–'}</span>
          <span class="overview__label">{t(lang, 'summary.openNow')}</span>
          <span class="overview__total">{total === 1 ? t(lang, 'summary.totalOne') : t(lang, 'summary.total', { n: total })}</span>
        </p>
        <div class="overview__bar" aria-hidden="true">
          <div class="overview__fill" style={{ width: `${share}%` }} />
        </div>
      </div>
      <div class="overview__data">
        <p class="overview__updated">
          {weather.status === 'loading' && t(lang, 'weather.loading')}
          {weather.status === 'ready' && t(lang, 'data.weather', { time: formatUpdated(lang, weather.fetchedAt) })}
        </p>
        {checked && <p class="overview__checked">{t(lang, 'data.checked', { date: formatFullDate(lang, checked) })}</p>}
        <DataLinks lang={lang} />
      </div>
    </section>
  );
}
