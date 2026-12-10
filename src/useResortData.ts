import { useEffect, useMemo, useState } from 'preact/hooks';
import { withTimeout } from './async';
import { loadAlerts, type AlertsById } from './data/alerts';
import { loadOverrides } from './data/loadOverrides';
import { loadResorts } from './data/loadResorts';
import { computeStatus, todayInJapan } from './data/status';
import { loadConditions } from './data/weather';
import type { ResortView } from './filters';
import type { LoadState, WeatherState } from './pages/ResortList';
import { safeStorage } from './storage';
import type { Conditions, Resort, StatusOverride } from './types';

/** After this, show season-only status instead of waiting for Open-Meteo. */
export const WEATHER_TIMEOUT_MS = 8000;

type DataState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; resorts: Resort[]; overrides: Record<string, StatusOverride> };

/**
 * Loads the resorts and official overrides, then the weather (snapshot or live,
 * given up on after WEATHER_TIMEOUT_MS), and computes each resort's status for
 * today in Japan. The resort list shows as soon as it is in; weather fills in.
 */
export function useResortData(): {
  state: LoadState;
  weather: WeatherState;
  knownIds: ReadonlySet<string> | null;
  today: string;
} {
  const [data, setData] = useState<DataState>({ status: 'loading' });
  const [conditions, setConditions] = useState<Record<string, Conditions>>({});
  const [weather, setWeather] = useState<WeatherState>({ status: 'loading' });
  const [alerts, setAlerts] = useState<AlertsById>({});

  useEffect(() => {
    // Alerts are extra: they fill in when they arrive, and their failure is silent.
    void loadAlerts((u) => fetch(u), new Date(), todayInJapan(new Date())).then(setAlerts);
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
      const a = alerts[resort.id];
      return {
        resort,
        conditions: c,
        status: computeStatus(resort, c, data.overrides[resort.id] ?? null, today),
        ...(a?.length ? { alerts: a } : {}),
      };
    });
    return { status: 'ready', views };
  }, [data, conditions, alerts, today]);

  const knownIds = useMemo(
    () => (data.status === 'ready' ? new Set(data.resorts.map((r) => r.id)) : null),
    [data],
  );

  return { state, weather, knownIds, today };
}
