import { useEffect, useMemo, useState } from 'preact/hooks';
import { FilterBar } from '../components/FilterBar';
import { Overview } from '../components/Overview';
import { JAPAN_BOUNDS, markersFor, statusLegend } from '../components/mapMarkers';
import { ResortCard } from '../components/ResortCard';
import { ResortMap } from '../components/ResortMap';
import { RouteStrip } from '../components/RouteStrip';
import { DEFAULT_FILTERS, filtersToQuery, filterViews, LIST_MODES, profileCounts, sortViews, statusCounts, townOptions, type Filters, type ResortView } from '../filters';
import { displayName, t, type Lang } from '../i18n';
import { resortHref } from '../router';
import { suggestResorts } from '../search';
import { lastChecked, openSummary } from '../stats';
import { useMediaQuery } from '../useMediaQuery';

export type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; views: ResortView[] };

export type WeatherState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; fetchedAt: string };

export const PAGE_SIZE = 60;
/** Placeholder cards shown while weather loads: enough to fill a screen. */
export const PLACEHOLDER_CARDS = 12;
/** From this width the Japan map sits beside the list instead of behind a toggle. */
export const WIDE_QUERY = '(min-width: 960px)';

interface Props {
  state: LoadState;
  weather: WeatherState;
  filters: Filters;
  onFiltersChange: (f: Filters) => void;
  lang: Lang;
}

export function ResortList({ state, weather, filters, onFiltersChange, lang }: Props) {
  const views = useMemo(() => (state.status === 'ready' ? state.views : []), [state]);
  const prefectures = useMemo(() => [...new Set(views.map((v) => v.resort.prefecture))].sort(), [views]);
  const towns = useMemo(() => townOptions(views, filters, lang), [views, filters, lang]);
  const counts = useMemo(() => statusCounts(views, filters), [views, filters]);
  const levelCounts = useMemo(() => profileCounts(views, filters), [views, filters]);
  const suggestions = useMemo(
    () => [...new Set(views.map((v) => displayName(v.resort, lang).primary))].sort((a, b) => a.localeCompare(b, lang)),
    [views, lang],
  );
  const shown = useMemo(
    () => sortViews(filterViews(views, filters), filters.sort, lang),
    [views, filters, lang],
  );
  const markers = useMemo(() => markersFor(shown, lang), [shown, lang]);
  const legend = useMemo(() => statusLegend(markers, lang), [markers, lang]);
  const layerNames = useMemo(
    () => ({ standard: t(lang, 'map.standard'), photo: t(lang, 'map.photo'), terrain: t(lang, 'map.terrain') }),
    [lang],
  );
  const alertCount = useMemo(
    () => filterViews(views, { ...filters, alerts: false }).filter((v) => v.alerts?.length).length,
    [views, filters],
  );
  const summary = useMemo(() => openSummary(views, filters), [views, filters]);
  const checked = useMemo(() => lastChecked(views), [views]);
  // Place filters zoom the map to their results; with none, it shows all of Japan.
  const placeKey = [filters.q, filters.regions, filters.prefectures, filters.towns].flat().join('|');
  const fitToMarkers = placeKey.replace(/\|/g, '') !== '';
  const [limit, setLimit] = useState(PAGE_SIZE);
  const wide = useMediaQuery(WIDE_QUERY);
  useEffect(() => setLimit(PAGE_SIZE), [filters]);

  if (state.status === 'loading') return <p class="muted">{t(lang, 'list.loading')}</p>;
  if (state.status === 'error') return <p role="alert" class="error">{state.message}</p>;

  const plainList = filtersToQuery({ ...filters, sort: DEFAULT_FILTERS.sort, view: DEFAULT_FILTERS.view }) === '';
  const left = shown.length - limit;
  const countText = shown.length === 1 ? t(lang, 'list.countOne') : t(lang, 'list.count', { n: shown.length });
  const listBar = (
    <div class="list-bar">
      <p class="muted list-bar__text">
        <span class="list-bar__count">{countText}</span>
      </p>
      {!wide && (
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
      )}
    </div>
  );

  let cards;
  if (shown.length === 0) {
    const near = filters.q ? suggestResorts(views, filters.q, 3) : [];
    cards = (
      <div class="empty">
        <p>{t(lang, 'list.empty')}</p>
        {near.length > 0 && (
          <p class="empty__near">
            {t(lang, 'list.didYouMean')}{' '}
            {near.map((v, i) => (
              <span key={v.resort.id}>
                {i > 0 && t(lang, 'list.or')}
                <a href={resortHref(v.resort.id)}>{displayName(v.resort, lang).primary}</a>
              </span>
            ))}
          </p>
        )}
      </div>
    );
  } else if (weather.status === 'loading') {
    // Status and order depend on weather; hold the space until it arrives so cards don't jump.
    cards = (
      <div class="grid" aria-busy="true">
        {Array.from({ length: Math.min(shown.length, PLACEHOLDER_CARDS) }, (_, i) => (
          <div key={i} class="card card--placeholder" aria-hidden="true" />
        ))}
      </div>
    );
  } else {
    cards = (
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
    );
  }

  return (
    <section>
      <Overview open={summary.open} total={summary.total} weather={weather} checked={checked} lang={lang} />
      <FilterBar
        filters={filters}
        onChange={onFiltersChange}
        lang={lang}
        prefectures={prefectures}
        towns={towns}
        counts={counts}
        suggestions={suggestions}
        profileCounts={levelCounts}
      />
      {/* Only on the plain list: with a filter set, the reader is looking for something else. */}
      {plainList && <RouteStrip views={views} lang={lang} onShowAll={() => onFiltersChange({ ...filters, routes: true })} />}
      {(alertCount > 0 || filters.alerts) && (
        <div role="status" class="banner banner--alert">
          <span aria-hidden="true">⚠ </span>
          {alertCount === 1 ? t(lang, 'list.alertsOne') : t(lang, 'list.alerts', { n: alertCount })}{' '}
          <button type="button" class="link-button" onClick={() => onFiltersChange({ ...filters, alerts: !filters.alerts })}>
            {filters.alerts ? t(lang, 'list.alertsAll') : t(lang, 'list.alertsShow')}
          </button>
        </div>
      )}
      {weather.status === 'error' && (
        <p role="status" class="banner">{t(lang, 'weather.unavailable')}</p>
      )}
      {wide ? (
        <div class="split">
          <aside class="split__map">
            <ResortMap
              markers={markers}
              legend={legend}
              layerNames={layerNames}
              bounds={JAPAN_BOUNDS}
              fitToMarkers={fitToMarkers}
              viewKey={placeKey}
              label={t(lang, 'view.map')}
              lang={lang}
              class="map--side"
            />
          </aside>
          <div class="split__list">
            {listBar}
            {cards}
          </div>
        </div>
      ) : (
        <>
          {listBar}
          {filters.view === 'map' && shown.length > 0 ? (
            <ResortMap
              markers={markers}
              legend={legend}
              layerNames={layerNames}
              bounds={JAPAN_BOUNDS}
              fitToMarkers={fitToMarkers}
              viewKey={placeKey}
              label={t(lang, 'view.map')}
              lang={lang}
            />
          ) : (
            cards
          )}
        </>
      )}
    </section>
  );
}
