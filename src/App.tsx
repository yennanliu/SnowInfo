import { useEffect } from 'preact/hooks';
import { Attribution } from './components/Attribution';
import { BackToTop } from './components/BackToTop';
import { CompareTray } from './components/CompareButton';
import { DataUpdated } from './components/DataUpdated';
import { LangSwitch } from './components/LangSwitch';
import { ThemeSwitch } from './components/ThemeSwitch';
import { CompareContext } from './compareContext';
import { compareHref, COMPARE_PATH } from './data/compare';
import { t } from './i18n';
import { lazyPage } from './lazy';
import { Landing } from './pages/Landing';
import { ResortList } from './pages/ResortList';
import { useLang, useTheme } from './preferences';
import { AI_PATH, PLANS_PATH, useHashRoute, type Route } from './router';
import { lastChecked } from './stats';
import { useCompareSelection } from './useCompareSelection';
import { useResortData } from './useResortData';
import { useUrlFilters } from './useUrlFilters';

export { WEATHER_TIMEOUT_MS } from './useResortData';

// The landing page and the list are in the main bundle; the other pages load when first shown.
const AiPlanner = lazyPage(() => import('./pages/AiPlanner').then((m) => m.AiPlanner));
const Compare = lazyPage(() => import('./pages/Compare').then((m) => m.Compare));
const ResortDetail = lazyPage(() => import('./pages/ResortDetail').then((m) => m.ResortDetail));
const TrailMap = lazyPage(() => import('./pages/TrailMap').then((m) => m.TrailMap));
const TravelPlans = lazyPage(() => import('./pages/TravelPlans').then((m) => m.TravelPlans));
const PAGE_FOR: Partial<Record<Route['name'], { preload: () => Promise<unknown> }>> = {
  ai: AiPlanner, compare: Compare, resort: ResortDetail, trailmap: TrailMap, plans: TravelPlans,
};

export function App() {
  const route = useHashRoute();
  const [lang, setLang] = useLang();
  const [theme, setTheme] = useTheme();
  const { state, weather, knownIds, today } = useResortData();
  const { filters, setFilters, listHref } = useUrlFilters(route);
  const compare = useCompareSelection(route, knownIds);
  const compareIds = compare.ids;

  useEffect(() => window.scrollTo?.(0, 0), [route.name]);

  // Fetch this page's code while the data loads, instead of after; then, when
  // the browser is idle, the resort page, which most visits open next.
  useEffect(() => {
    PAGE_FOR[route.name]?.preload().catch(() => {});
  }, [route.name]);
  const dataReady = state.status === 'ready';
  useEffect(() => {
    if (!dataReady) return;
    const id = setTimeout(() => void ResortDetail.preload().catch(() => {}), 2000);
    return () => clearTimeout(id);
  }, [dataReady]);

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
            <h1 class="site-title"><a href="#/">{logo}<span class="site-title__text">SnowInfo</span></a></h1>
          ) : (
            <p class="site-title"><a href="#/">{logo}<span class="site-title__text">SnowInfo</span></a></p>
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
