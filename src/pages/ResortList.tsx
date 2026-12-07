import { useEffect, useMemo, useState } from 'preact/hooks';
import { FilterBar } from '../components/FilterBar';
import { markersFor } from '../components/mapMarkers';
import { ResortCard } from '../components/ResortCard';
import { ResortMap } from '../components/ResortMap';
import { filterViews, LIST_MODES, sortViews, type Filters, type ResortView } from '../filters';
import { t, type Lang } from '../i18n';

export type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; views: ResortView[] };

export type WeatherState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; fetchedAt: string };

export const PAGE_SIZE = 60;
/** Placeholder cards shown while weather loads: enough to fill a screen. */
export const PLACEHOLDER_CARDS = 12;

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
  const markers = useMemo(() => markersFor(shown, lang), [shown, lang]);
  const [limit, setLimit] = useState(PAGE_SIZE);
  useEffect(() => setLimit(PAGE_SIZE), [filters]);

  if (state.status === 'loading') return <p class="muted">{t(lang, 'list.loading')}</p>;
  if (state.status === 'error') return <p role="alert" class="error">{state.message}</p>;

  const left = shown.length - limit;
  return (
    <section>
      <FilterBar filters={filters} onChange={onFiltersChange} lang={lang} prefectures={prefectures} />
      {weather.status === 'error' && (
        <p role="status" class="banner">{t(lang, 'weather.unavailable')}</p>
      )}
      <div class="list-bar">
        <p class="muted list-bar__text">
          <span>{shown.length === 1 ? t(lang, 'list.countOne') : t(lang, 'list.count', { n: shown.length })}</span>
          {/* Always present, so the bar keeps its height when weather arrives. */}
          <span class="list-bar__weather">
            {weather.status === 'loading' && t(lang, 'weather.loading')}
            {weather.status === 'ready' &&
              t(lang, 'weather.updated', { time: new Date(weather.fetchedAt).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }) })}
          </span>
        </p>
        <div class="segmented" role="group">
          {LIST_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={filters.view === mode}
              onClick={() => onFiltersChange({ ...filters, view: mode })}
            >
              {t(lang, `view.${mode}`)}
            </button>
          ))}
        </div>
      </div>
      {shown.length === 0 ? (
        <p class="empty">{t(lang, 'list.empty')}</p>
      ) : filters.view === 'map' ? (
        <ResortMap markers={markers} label={t(lang, 'view.map')} />
      ) : weather.status === 'loading' ? (
        // Status and order depend on weather; hold the space until it arrives so cards don't jump.
        <div class="grid" aria-busy="true">
          {Array.from({ length: Math.min(shown.length, PLACEHOLDER_CARDS) }, (_, i) => (
            <div key={i} class="card card--placeholder" aria-hidden="true" />
          ))}
        </div>
      ) : (
        <>
          <div class="grid">
            {shown.slice(0, limit).map((v) => (
              <ResortCard key={v.resort.id} view={v} lang={lang} />
            ))}
          </div>
          {left > 0 && (
            <button type="button" class="show-more" onClick={() => setLimit(limit + PAGE_SIZE)}>
              {t(lang, 'list.showMore', { n: left })}
            </button>
          )}
        </>
      )}
    </section>
  );
}
