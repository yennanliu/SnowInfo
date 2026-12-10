import { useEffect, useMemo, useState } from 'preact/hooks';
import { withTimeout } from './async';
import { Attribution } from './components/Attribution';
import { DataUpdated } from './components/DataUpdated';
import { lastChecked } from './stats';
import { BackToTop } from './components/BackToTop';
import { CompareTray } from './components/CompareButton';
import { CompareContext, type CompareSelection } from './compareContext';
import { compareHref, COMPARE_PATH, readCompare, toggleCompare, writeCompare } from './data/compare';
import { LangSwitch } from './components/LangSwitch';
import { ThemeSwitch } from './components/ThemeSwitch';
import { loadOverrides } from './data/loadOverrides';
import { loadResorts } from './data/loadResorts';
import { computeStatus, todayInJapan } from './data/status';
import { loadConditions } from './data/weather';
import { filtersToQuery, queryToFilters, type Filters, type ResortView } from './filters';
import { detectLang, t, type Lang } from './i18n';
import { lazyPage } from './lazy';
import { Landing } from './pages/Landing';
import { ResortList, type LoadState, type WeatherState } from './pages/ResortList';
import { AI_PATH, listHref as toListHref, PLANS_PATH, useHashRoute, type Route } from './router';
import type { Conditions, Resort, StatusOverride } from './types';
import { applyTheme, readTheme, THEME_KEY, type Theme } from './theme';
import { hashQuery } from './url';

// The landing page and the list are in the main bundle; the other pages load when first shown.
const AiPlanner = lazyPage(() => import('./pages/AiPlanner').then((m) => m.AiPlanner));
const Compare = lazyPage(() => import('./pages/Compare').then((m) => m.Compare));
const ResortDetail = lazyPage(() => import('./pages/ResortDetail').then((m) => m.ResortDetail));
const TrailMap = lazyPage(() => import('./pages/TrailMap').then((m) => m.TrailMap));
const TravelPlans = lazyPage(() => import('./pages/TravelPlans').then((m) => m.TravelPlans));
const PAGE_FOR: Partial<Record<Route['name'], { preload: () => Promise<unknown> }>> = {
  ai: AiPlanner, compare: Compare, resort: ResortDetail, trailmap: TrailMap, plans: TravelPlans,
};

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
  const [theme, setTheme] = useState<Theme>(() => readTheme(safeStorage()));
  const [filters, setFilters] = useState<Filters>(() => queryToFilters(hashQuery(window.location.hash)));
  const [data, setData] = useState<DataState>({ status: 'loading' });
  const [conditions, setConditions] = useState<Record<string, Conditions>>({});
  const [weather, setWeather] = useState<WeatherState>({ status: 'loading' });
  const [compareIds, setCompareIds] = useState<string[]>(() => readCompare(safeStorage()));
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
    applyTheme(theme);
    try {
      if (theme === 'system') safeStorage()?.removeItem(THEME_KEY);
      else safeStorage()?.setItem(THEME_KEY, theme);
    } catch {
      // Best effort, like the language.
    }
  }, [theme]);

  // A link from the landing page carries filters in the URL; pick them up on arrival.
  // Runs before the effect below, which rewrites the URL from the filters.
  useEffect(() => {
    if (route.name === 'list') setFilters(queryToFilters(hashQuery(window.location.hash)));
  }, [route]);

  useEffect(() => {
    if (route.name !== 'list') return;
    // Also moves old "#/?q=x" links to "#/resorts?q=x".
    const next = toListHref(filtersToQuery(filters));
    if (next !== window.location.hash) history.replaceState(null, '', next);
  }, [filters, route.name]);

  useEffect(() => window.scrollTo?.(0, 0), [route.name]);

  // Fetch this page's code while the data loads, instead of after; then, when
  // the browser is idle, the resort page, which most visits open next.
  useEffect(() => {
    PAGE_FOR[route.name]?.preload().catch(() => {});
  }, [route.name]);
  const dataReady = data.status === 'ready';
  useEffect(() => {
    if (!dataReady) return;
    const id = setTimeout(() => void ResortDetail.preload().catch(() => {}), 2000);
    return () => clearTimeout(id);
  }, [dataReady]);

  // A shared comparison link becomes the selection; on the compare page the link follows the selection.
  const linkIds = route.name === 'compare' ? route.ids.join(',') : null;
  useEffect(() => {
    if (linkIds) setCompareIds(linkIds.split(','));
  }, [linkIds]);
  useEffect(() => {
    writeCompare(safeStorage(), compareIds);
    if (route.name !== 'compare') return;
    const next = compareHref(compareIds);
    if (next !== window.location.hash) history.replaceState(null, '', next);
  }, [compareIds, route.name]);
  // Drop ids of resorts that are not in the data (an old or mistyped link).
  useEffect(() => {
    if (data.status !== 'ready') return;
    const known = new Set(data.resorts.map((r) => r.id));
    setCompareIds((ids) => (ids.every((id) => known.has(id)) ? ids : ids.filter((id) => known.has(id))));
  }, [data, linkIds]);
  const compare: CompareSelection = useMemo(
    () => ({ ids: compareIds, toggle: (id) => setCompareIds((ids) => toggleCompare(ids, id)), set: setCompareIds }),
    [compareIds],
  );


  useEffect(() => {
    Promise.all([loadResorts(), loadOverrides()])
      .then(([resorts, overrides]) => {
        setData({ status: 'ready', resorts, overrides });
        return withTimeout(
          loadConditions(resorts, { fetchFn: (u) => fetch(u), storage: safeStorage(), now: () => new Date() }),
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

  const listHref = toListHref(filtersToQuery(filters));
  let page;
  if (route.name === 'home') {
    page = <Landing state={state} weather={weather} lang={lang} />;
  } else if (route.name === 'ai') {
    page = <AiPlanner lang={lang} />;
  } else if (route.name === 'plans') {
    page = <TravelPlans lang={lang} views={state.status === 'ready' ? state.views : null} />;
  } else if (route.name === 'compare' && state.status === 'ready') {
    page = <Compare views={state.views} lang={lang} />;
  } else if (route.name === 'list') {
    page = <ResortList state={state} weather={weather} filters={filters} onFiltersChange={setFilters} lang={lang} />;
  } else if (route.name === 'trailmap' && state.status === 'ready') {
    page = <TrailMap view={state.views.find((v) => v.resort.id === route.id)} lang={lang} />;
  } else if (state.status !== 'ready') {
    page = <ResortList state={state} weather={weather} filters={filters} onFiltersChange={setFilters} lang={lang} />;
  } else {
    const view = route.name === 'resort' ? state.views.find((v) => v.resort.id === route.id) : undefined;
    page = <ResortDetail view={view} weather={weather} lang={lang} today={today} backHref={listHref} />;
  }

  const logo = (
    <svg class="site-title__logo" viewBox="0 0 64 64" width="28" height="28" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#2563eb" />
      <path d="M8 50 26 22l9 13 6-8 15 23z" fill="#fff" />
      <path d="m26 22-5 8 5-3 4 3z" fill="#bfdbfe" />
    </svg>
  );

  return (
    <CompareContext.Provider value={compare}>
      <header class="site-header">
        <div>
          {route.name === 'list' ? (
            <h1 class="site-title"><a href="#/">{logo}SnowInfo</a></h1>
          ) : (
            <p class="site-title"><a href="#/">{logo}SnowInfo</a></p>
          )}
          <p class="muted">{t(lang, 'site.tagline')}</p>
        </div>
        <nav class="site-nav" aria-label="SnowInfo">
          <a href="#/" aria-current={route.name === 'home' ? 'page' : undefined}>{t(lang, 'nav.home')}</a>
          <a href={listHref} aria-current={route.name === 'list' ? 'page' : undefined}>{t(lang, 'nav.resorts')}</a>
          <a href={AI_PATH} aria-current={route.name === 'ai' ? 'page' : undefined}>{t(lang, 'nav.ai')}</a>
          <a href={PLANS_PATH} aria-current={route.name === 'plans' ? 'page' : undefined}>{t(lang, 'nav.plans')}</a>
          <a href={compareIds.length ? compareHref(compareIds) : COMPARE_PATH} aria-current={route.name === 'compare' ? 'page' : undefined}>{t(lang, 'nav.compare')}</a>
        </nav>
        <div class="site-header__controls">
          <ThemeSwitch theme={theme} onChange={setTheme} lang={lang} />
          <LangSwitch lang={lang} onChange={setLang} />
        </div>
      </header>
      <main>
        {page}
      </main>
      <div class="site-updated">
        <DataUpdated weather={weather} resortsChecked={state.status === 'ready' ? lastChecked(state.views) : null} lang={lang} />
      </div>
      <Attribution lang={lang} />
      {route.name !== 'compare' && <CompareTray lang={lang} />}
      <BackToTop lang={lang} />
    </CompareContext.Provider>
  );
}
