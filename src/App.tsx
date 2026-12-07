import { useEffect, useMemo, useState } from 'preact/hooks';
import { withTimeout } from './async';
import { Attribution } from './components/Attribution';
import { LangSwitch } from './components/LangSwitch';
import { loadOverrides } from './data/loadOverrides';
import { loadResorts } from './data/loadResorts';
import { computeStatus, todayInJapan } from './data/status';
import { fetchConditions } from './data/weather';
import { filtersToQuery, queryToFilters, type Filters, type ResortView } from './filters';
import { detectLang, t, type Lang } from './i18n';
import { ResortDetail } from './pages/ResortDetail';
import { ResortList, type LoadState, type WeatherState } from './pages/ResortList';
import { useHashRoute } from './router';
import type { Conditions, Resort, StatusOverride } from './types';
import { hashQuery, withHashQuery } from './url';

const LANG_KEY = 'snowinfo:lang';
/** After this, show season-only status instead of waiting for Open-Meteo. */
export const WEATHER_TIMEOUT_MS = 8000;

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

type DataState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; resorts: Resort[]; overrides: Record<string, StatusOverride> };

export function App() {
  const [lang, setLang] = useState<Lang>(() =>
    detectLang(safeStorage()?.getItem(LANG_KEY) ?? null, navigator.languages ?? [navigator.language]),
  );
  const [filters, setFilters] = useState<Filters>(() => queryToFilters(hashQuery(window.location.hash)));
  const [data, setData] = useState<DataState>({ status: 'loading' });
  const [conditions, setConditions] = useState<Record<string, Conditions>>({});
  const [weather, setWeather] = useState<WeatherState>({ status: 'loading' });
  const route = useHashRoute();

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      safeStorage()?.setItem(LANG_KEY, lang);
    } catch {
      // Storage full or blocked: remembering the language is best effort.
    }
  }, [lang]);

  useEffect(() => {
    if (route.name !== 'list') return;
    const next = withHashQuery(window.location.hash, filtersToQuery(filters));
    if (next !== (window.location.hash || '#/')) history.replaceState(null, '', next);
  }, [filters, route.name]);

  useEffect(() => window.scrollTo?.(0, 0), [route.name]);

  useEffect(() => {
    Promise.all([loadResorts(), loadOverrides()])
      .then(([resorts, overrides]) => {
        setData({ status: 'ready', resorts, overrides });
        return withTimeout(
          fetchConditions(resorts, { fetchFn: (u) => fetch(u), storage: safeStorage(), now: () => new Date() }),
          WEATHER_TIMEOUT_MS,
        )
          .then((c) => {
            setConditions(c);
            setWeather({ status: 'ready', fetchedAt: Object.values(c)[0]?.fetchedAt ?? new Date().toISOString() });
          })
          .catch(() => setWeather({ status: 'error' }));
      })
      .catch((e: unknown) => setData({ status: 'error', message: e instanceof Error ? e.message : String(e) }));
  }, []);

  const today = todayInJapan(new Date());
  const state: LoadState = useMemo(() => {
    if (data.status !== 'ready') return data;
    const views: ResortView[] = data.resorts.map((resort) => {
      const c = conditions[resort.id] ?? null;
      return { resort, conditions: c, status: computeStatus(resort, c, data.overrides[resort.id] ?? null, today) };
    });
    return { status: 'ready', views };
  }, [data, conditions, today]);

  const listHref = withHashQuery('#/', filtersToQuery(filters));
  let page;
  if (route.name === 'list') {
    page = <ResortList state={state} weather={weather} filters={filters} onFiltersChange={setFilters} lang={lang} />;
  } else if (state.status !== 'ready') {
    page = <ResortList state={state} weather={weather} filters={filters} onFiltersChange={setFilters} lang={lang} />;
  } else {
    const view = route.name === 'resort' ? state.views.find((v) => v.resort.id === route.id) : undefined;
    page = <ResortDetail view={view} weather={weather} lang={lang} today={today} backHref={listHref} />;
  }

  return (
    <>
      <header class="site-header">
        <div>
          {route.name === 'list' ? (
            <h1 class="site-title"><a href={listHref}>SnowInfo</a></h1>
          ) : (
            <p class="site-title"><a href={listHref}>SnowInfo</a></p>
          )}
          <p class="muted">{t(lang, 'site.tagline')}</p>
        </div>
        <LangSwitch lang={lang} onChange={setLang} />
      </header>
      <main>
        {page}
      </main>
      <Attribution lang={lang} />
    </>
  );
}
