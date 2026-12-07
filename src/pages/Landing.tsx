import { useMemo, useState } from 'preact/hooks';
import { DataLinks } from '../components/Overview';
import { JAPAN_BOUNDS, markersFor, statusLegend } from '../components/mapMarkers';
import { ResortCard } from '../components/ResortCard';
import { ResortMap } from '../components/ResortMap';
import { DEFAULT_FILTERS, filterViews, filtersToQuery, FRESH_SNOW_CM, profileCounts, statusCounts, type Filters, type ProfileCounts } from '../filters';
import { ProfileFilters } from '../components/ProfileFilters';
import { formatUpdated, t, type Lang } from '../i18n';
import { AI_PATH, listHref } from '../router';
import { deepestSnow, openSummary } from '../stats';
import { REGIONS, SNOW_STATUSES, type Region, type SnowStatus } from '../types';
import type { LoadState, WeatherState } from './ResortList';

interface Props {
  state: LoadState;
  weather: WeatherState;
  lang: Lang;
}

const FEATURED = 6;

interface MapFiltersProps {
  filters: Filters;
  onChange: (f: Filters) => void;
  counts: Record<SnowStatus, number>;
  levelCounts: ProfileCounts;
  regions: { region: Region; count: number }[];
  shown: number;
  total: number;
  lang: Lang;
}

/** Status chips, region and fresh snow for the landing map; the list page has the full filter bar. */
function MapFilters({ filters, onChange, counts, levelCounts, regions, shown, total, lang }: MapFiltersProps) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const toggle = (s: SnowStatus) =>
    set({ statuses: filters.statuses.includes(s) ? filters.statuses.filter((x) => x !== s) : [...filters.statuses, s] });
  const freshHint = t(lang, 'filters.freshHint', { n: FRESH_SNOW_CM });
  const filtered = shown !== total;
  return (
    <div class="map-filters">
      <div class="filters__chips" role="group" aria-label={t(lang, 'landing.mapFilters')}>
        {regions.length > 1 && (
          <label class="pill-select">
            <span>{t(lang, 'filters.region')}</span>
            <select
              value={filters.regions[0] ?? ''}
              onChange={(e) => set({ regions: e.currentTarget.value ? [e.currentTarget.value as Region] : [] })}
            >
              <option value="">{t(lang, 'filters.all')}</option>
              {regions.map(({ region, count }) => (
                <option key={region} value={region}>{`${t(lang, `region.${region}`)} (${count})`}</option>
              ))}
            </select>
          </label>
        )}
        {SNOW_STATUSES.filter((s) => counts[s] > 0 || filters.statuses.includes(s)).map((s) => (
          <button
            key={s}
            type="button"
            class={`chip st--${s}`}
            aria-pressed={filters.statuses.includes(s)}
            onClick={() => toggle(s)}
          >
            <span class="chip__dot" aria-hidden="true" />
            {t(lang, `status.${s}`)}
            <span class="chip__count" aria-hidden="true">{counts[s]}</span>
            <span class="visually-hidden">{` (${counts[s]})`}</span>
          </button>
        ))}
        <button
          type="button"
          class="chip chip--fresh"
          aria-pressed={filters.fresh}
          title={freshHint}
          aria-label={`${t(lang, 'filters.fresh')} (${freshHint})`}
          onClick={() => set({ fresh: !filters.fresh })}
        >
          <span aria-hidden="true">❄</span>
          {t(lang, 'filters.fresh')}
        </button>
      </div>
      <ProfileFilters filters={filters} onChange={onChange} counts={levelCounts} lang={lang} />
      <p class="map-filters__summary" aria-live="polite">
        <span>{t(lang, 'landing.mapShowing', { n: shown, total })}</span>
        {filtered && (
          <>
            <button type="button" class="link-button" onClick={() => onChange(DEFAULT_FILTERS)}>
              {t(lang, 'landing.mapShowAll')}
            </button>
            <a href={listHref(filtersToQuery({ ...filters, view: 'map' }))}>{t(lang, 'landing.mapInList')}</a>
          </>
        )}
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div class="stat">
      <dt class="stat__label">{label}</dt>
      <dd class="stat__value">{value}</dd>
    </div>
  );
}

/** Mountains drawn behind the headline. */
const ridge = (
  <svg class="hero__ridge" viewBox="0 0 1200 160" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 160V96l120-48 90 40 140-78 120 70 80-30 150 66 110-52 130 60 120-44 140 50v80z" class="hero__ridge-back" />
    <path d="M0 160v-34l150-40 110 34 160-56 140 62 120-30 170 46 130-34 220 52v0z" class="hero__ridge-front" />
  </svg>
);

export function Landing({ state, weather, lang }: Props) {
  const views = state.status === 'ready' ? state.views : [];
  const ready = state.status === 'ready';
  const counted = ready && weather.status !== 'loading';
  const summary = useMemo(() => openSummary(views, DEFAULT_FILTERS), [views]);
  const featured = useMemo(() => deepestSnow(views, FEATURED), [views]);
  const [mapFilters, setMapFilters] = useState<Filters>(DEFAULT_FILTERS);
  const mapViews = useMemo(() => filterViews(views, mapFilters), [views, mapFilters]);
  const mapCounts = useMemo(() => statusCounts(views, mapFilters), [views, mapFilters]);
  const mapLevelCounts = useMemo(() => profileCounts(views, mapFilters), [views, mapFilters]);
  const markers = useMemo(() => markersFor(mapViews, lang), [mapViews, lang]);
  const regions = useMemo(
    () => REGIONS.map((r) => ({ region: r, count: views.filter((v) => v.resort.region === r).length })).filter((r) => r.count > 0),
    [views],
  );
  const [q, setQ] = useState('');
  const layerNames = { standard: t(lang, 'map.standard'), photo: t(lang, 'map.photo'), terrain: t(lang, 'map.terrain') };

  const deepest = featured[0]?.conditions;
  const search = (e: Event) => {
    e.preventDefault();
    window.location.hash = listHref(filtersToQuery({ ...DEFAULT_FILTERS, q: q.trim() }));
  };

  return (
    <div class="landing">
      <section class="hero">
        <div class="hero__body">
          <h1 class="hero__title">{t(lang, 'landing.title')}</h1>
          <p class="hero__lead">{t(lang, 'landing.lead', { n: ready ? views.length : '…' })}</p>
          <form role="search" class="hero__search" onSubmit={search}>
            <input
              type="search"
              aria-label={t(lang, 'landing.searchLabel')}
              placeholder={t(lang, 'filters.search')}
              value={q}
              onInput={(e) => setQ((e.target as HTMLInputElement).value)}
            />
            <button type="submit" class="button button--primary">{t(lang, 'landing.searchButton')}</button>
          </form>
          <p class="hero__actions">
            <a class="button button--primary" href={listHref('')}>{t(lang, 'landing.browse')}</a>
            <a class="button" href={listHref('status=open')}>{t(lang, 'landing.openOnly')}</a>
          </p>
        </div>
        {ridge}
      </section>

      <dl class="stats-row">
        <Stat label={t(lang, 'landing.statOpen')} value={counted ? String(summary.open) : '–'} />
        <Stat label={t(lang, 'landing.statTotal')} value={ready ? String(summary.total) : '–'} />
        <Stat label={t(lang, 'landing.statDeepest')} value={counted && deepest ? `${deepest.snowDepthCm} cm` : '–'} />
        <Stat
          label={t(lang, 'landing.statUpdated')}
          value={weather.status === 'ready' ? formatUpdated(lang, weather.fetchedAt) : '–'}
        />
      </dl>

      {counted && featured.length > 0 && (
        <section class="landing__section">
          <div class="landing__head">
            <h2>{t(lang, 'landing.deepest')}</h2>
            <a href={listHref('sort=snow')}>{t(lang, 'landing.seeAll')}</a>
          </div>
          <div class="grid">
            {featured.map((v) => <ResortCard key={v.resort.id} view={v} lang={lang} level={3} />)}
          </div>
        </section>
      )}

      {ready && (
        <section class="landing__section">
          <h2>{t(lang, 'landing.map')}</h2>
          <MapFilters
            filters={mapFilters}
            onChange={setMapFilters}
            counts={mapCounts}
            levelCounts={mapLevelCounts}
            regions={regions}
            shown={mapViews.length}
            total={views.length}
            lang={lang}
          />
          <ResortMap
            markers={markers}
            bounds={JAPAN_BOUNDS}
            fitToMarkers
            // Zoom to what the filters leave each time they change.
            viewKey={`landing?${filtersToQuery(mapFilters)}`}
            label={t(lang, 'landing.map')}
            tapToMove={t(lang, 'map.tapToMove')}
            legend={statusLegend(markers, lang)}
            layerNames={layerNames}
            lang={lang}
            class="map--landing"
          />
        </section>
      )}

      <section class="landing__section ai-teaser">
        <div>
          <h2>{t(lang, 'landing.aiTitle')}</h2>
          <p class="muted">{t(lang, 'landing.aiText')}</p>
        </div>
        <a class="button button--primary" href={AI_PATH}>{t(lang, 'landing.aiButton')}</a>
      </section>

      {regions.length > 0 && (
        <section class="landing__section">
          <h2>{t(lang, 'landing.regions')}</h2>
          <p class="region-links">
            {regions.map(({ region, count }) => (
              <a key={region} class="region-link" href={listHref(`region=${region}`)}>
                <span>{t(lang, `region.${region}`)}</span>
                <span class="region-link__count">{count}</span>
              </a>
            ))}
          </p>
        </section>
      )}

      <section class="landing__section">
        <h2>{t(lang, 'landing.how')}</h2>
        <div class="features">
          {(['Season', 'Snow', 'Runs'] as const).map((k) => (
            <div key={k} class="feature">
              <h3>{t(lang, `landing.how${k}Title`)}</h3>
              <p>{t(lang, `landing.how${k}`)}</p>
            </div>
          ))}
        </div>
        <DataLinks lang={lang} />
      </section>
    </div>
  );
}
