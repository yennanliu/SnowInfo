import { useMemo } from 'preact/hooks';
import { FilterBar } from '../components/FilterBar';
import { ResortCard } from '../components/ResortCard';
import { filterViews, sortViews, type Filters, type ResortView } from '../filters';
import { t, type Lang } from '../i18n';

export type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; views: ResortView[] };

export type WeatherState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; fetchedAt: string };

interface Props {
  state: LoadState;
  weather: WeatherState;
  filters: Filters;
  onFiltersChange: (f: Filters) => void;
  lang: Lang;
}

export function ResortList({ state, weather, filters, onFiltersChange, lang }: Props) {
  const views = state.status === 'ready' ? state.views : [];
  const prefectures = useMemo(() => [...new Set(views.map((v) => v.resort.prefecture))].sort(), [views]);
  const shown = useMemo(
    () => sortViews(filterViews(views, filters), filters.sort, lang),
    [views, filters, lang],
  );

  if (state.status === 'loading') return <p class="muted">{t(lang, 'list.loading')}</p>;
  if (state.status === 'error') return <p role="alert" class="error">{state.message}</p>;

  return (
    <section>
      <FilterBar filters={filters} onChange={onFiltersChange} lang={lang} prefectures={prefectures} />
      {weather.status === 'error' && (
        <p role="status" class="banner">{t(lang, 'weather.unavailable')}</p>
      )}
      <p class="muted">
        <span>{shown.length === 1 ? t(lang, 'list.countOne') : t(lang, 'list.count', { n: shown.length })}</span>
        {weather.status === 'ready' &&
          ` · ${t(lang, 'weather.updated', { time: new Date(weather.fetchedAt).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }) })}`}
      </p>
      {shown.length === 0 ? (
        <p class="empty">{t(lang, 'list.empty')}</p>
      ) : (
        <div class="grid">
          {shown.map((v) => (
            <ResortCard key={v.resort.id} view={v} lang={lang} />
          ))}
        </div>
      )}
    </section>
  );
}
