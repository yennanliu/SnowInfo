import { useEffect, useMemo, useState } from 'preact/hooks';
import { Attribution } from './components/Attribution';
import { LangSwitch } from './components/LangSwitch';
import { loadOverrides } from './data/loadOverrides';
import { loadResorts } from './data/loadResorts';
import { computeStatus, todayInJapan } from './data/status';
import { fetchConditions } from './data/weather';
import { filtersToQuery, queryToFilters, type Filters, type ResortView } from './filters';
import { detectLang, t, type Lang } from './i18n';
import { ResortList, type LoadState, type WeatherState } from './pages/ResortList';
import type { Conditions, Resort, StatusOverride } from './types';
import { hashQuery, withHashQuery } from './url';

const LANG_KEY = 'snowinfo:lang';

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

  useEffect(() => {
    document.documentElement.lang = lang;
    safeStorage()?.setItem(LANG_KEY, lang);
  }, [lang]);

  useEffect(() => {
    const next = withHashQuery(window.location.hash, filtersToQuery(filters));
    if (next !== (window.location.hash || '#/')) history.replaceState(null, '', next);
  }, [filters]);

  useEffect(() => {
    Promise.all([loadResorts(), loadOverrides()])
      .then(([resorts, overrides]) => {
        setData({ status: 'ready', resorts, overrides });
        return fetchConditions(resorts, { fetchFn: (u) => fetch(u), storage: safeStorage(), now: () => new Date() })
          .then((c) => {
            setConditions(c);
            setWeather({ status: 'ready', fetchedAt: Object.values(c)[0]?.fetchedAt ?? new Date().toISOString() });
          })
          .catch(() => setWeather({ status: 'error' }));
      })
      .catch((e: unknown) => setData({ status: 'error', message: e instanceof Error ? e.message : String(e) }));
  }, []);

  const state: LoadState = useMemo(() => {
    if (data.status !== 'ready') return data;
    const today = todayInJapan(new Date());
    const views: ResortView[] = data.resorts.map((resort) => {
      const c = conditions[resort.id] ?? null;
      return { resort, conditions: c, status: computeStatus(resort, c, data.overrides[resort.id] ?? null, today) };
    });
    return { status: 'ready', views };
  }, [data, conditions]);

  return (
    <>
      <header class="site-header">
        <div>
          <h1>SnowInfo</h1>
          <p class="muted">{t(lang, 'site.tagline')}</p>
        </div>
        <LangSwitch lang={lang} onChange={setLang} />
      </header>
      <main>
        <ResortList state={state} weather={weather} filters={filters} onFiltersChange={setFilters} lang={lang} />
      </main>
      <Attribution lang={lang} />
    </>
  );
}
