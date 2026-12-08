import { useState } from 'preact/hooks';
import type { Outlook, OutlookDay } from '../data/outlook';
import { HISTORY_SEASONS } from '../data/outlook';
import { compass, WX_ICON, wxKind } from '../data/weatherCodes';
import { formatDateFor, t, type Lang } from '../i18n';
import type { Resort } from '../types';
import { cm, deg } from './chartKit';
import { DailySnowChart, SeasonChart, TempChart } from './OutlookCharts';
import { SeasonSummary } from './SeasonSummary';
import { WinterChart } from './WinterChart';

/**
 * JMA map pages open at a spot when given this hash (the format the pages write
 * themselves when you pan, checked in December 2026).
 */
const jmaMap = (page: 'snow' | 'nowc', at: { lat: number; lon: number }, elements: string) =>
  `https://www.jma.go.jp/bosai/${page}/#lat:${at.lat.toFixed(6)}/lon:${at.lon.toFixed(6)}/zoom:10/colordepth:normal/elements:${elements}`;

/** Official and model weather pages for a spot. */
export function weatherLinks(at: { lat: number; lon: number }): { key: string; href: string }[] {
  return [
    { key: 'outlook.jmaSnow', href: jmaMap('snow', at, 'snowd') },
    { key: 'outlook.jmaRadar', href: jmaMap('nowc', at, 'hrpns&slmcs') },
    { key: 'outlook.jmaForecast', href: 'https://www.jma.go.jp/bosai/forecast/' },
    { key: 'outlook.jmaPortal', href: 'https://www.jma.go.jp/jma/kishou/know/bosai/snow_portal.html' },
    { key: 'outlook.windy', href: `https://www.windy.com/?${at.lat.toFixed(3)},${at.lon.toFixed(3)},10` },
    { key: 'outlook.openMeteo', href: 'https://open-meteo.com/' },
  ];
}

function Compare({ label, value, normal, lang }: { label: string; value: number; normal: number | null; lang: Lang }) {
  const pct = normal ? Math.round((value / normal) * 100) : null;
  const tone = pct === null ? null : pct >= 115 ? 'above' : pct <= 85 ? 'below' : 'near';
  return (
    <div class="compare">
      <dt class="compare__label">{label}</dt>
      <dd class="compare__value">{`${cm(value)} cm`}</dd>
      <dd class="compare__normal">
        {normal === null ? t(lang, 'outlook.noNormal') : t(lang, 'outlook.normalIs', { n: cm(normal) })}
        {pct !== null && tone && (
          <span class={`compare__tag compare__tag--${tone}`}>
            {`${tone === 'above' ? '▲' : tone === 'below' ? '▼' : '≈'} ${t(lang, 'outlook.pct', { n: pct })}`}
          </span>
        )}
      </dd>
    </div>
  );
}

function ForecastTable({ days, lang }: { days: OutlookDay[]; lang: Lang }) {
  const [open, setOpen] = useState(false);
  const ahead = days.filter((d) => d.kind !== 'past');
  return (
    <>
      <button type="button" class="link-button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? t(lang, 'outlook.hideTable') : t(lang, 'outlook.showTable')}
      </button>
      {open && (
        <div class="table-scroll" tabIndex={0} role="region" aria-label={t(lang, 'outlook.table')}>
          <table class="forecast">
            <thead>
              <tr>
                <th scope="col">{t(lang, 'outlook.date')}</th>
                <th scope="col">{t(lang, 'outlook.weather')}</th>
                <th scope="col" class="num">{t(lang, 'outlook.high')}</th>
                <th scope="col" class="num">{t(lang, 'outlook.low')}</th>
                <th scope="col" class="num">{t(lang, 'outlook.snow')}</th>
                <th scope="col" class="num">{t(lang, 'outlook.precip')}</th>
                <th scope="col" class="num">{t(lang, 'outlook.gust')}</th>
              </tr>
            </thead>
            <tbody>
              {ahead.map((d) => {
                const k = wxKind(d.code);
                return (
                  <tr key={d.date}>
                    <th scope="row">{d.kind === 'today' ? t(lang, 'snow.today') : formatDateFor(lang, d.date)}</th>
                    <td><span aria-hidden="true">{WX_ICON[k]} </span>{t(lang, `wx.${k}`)}</td>
                    <td class="num">{`${deg(d.tMax)}°`}</td>
                    <td class="num">{`${deg(d.tMin)}°`}</td>
                    <td class="num">{d.snowCm ? `${cm(d.snowCm)} cm` : '—'}</td>
                    <td class="num">{d.precipMm ? `${cm(d.precipMm)} mm` : '—'}</td>
                    <td class="num">{d.gustKmh === null ? '—' : `${Math.round(d.gustKmh)} km/h`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export type OutlookState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; outlook: Outlook };

interface Props {
  state: OutlookState;
  lang: Lang;
  at: { lat: number; lon: number };
  /** For the season summary: the planned dates. Without it there is no summary. */
  resort?: Pick<Resort, 'season' | 'availability'>;
  today?: string;
}

/** Current weather, this season and the next two weeks against normal, with official links. */
export function WeatherOutlook({ state, lang, at, resort, today }: Props) {
  const links = (
    <>
      <h3 class="panel__sub">{t(lang, 'outlook.official')}</h3>
      <ul class="links links--wx">
        {weatherLinks(at).map((l) => (
          <li key={l.href}>
            <a href={l.href} target="_blank" rel="noopener">{t(lang, l.key as Parameters<typeof t>[1])} <span aria-hidden="true">↗</span></a>
          </li>
        ))}
      </ul>
    </>
  );
  if (state.status !== 'ready') {
    return (
      <section class="panel" aria-busy={state.status === 'loading'}>
        <h2>{t(lang, 'outlook.title')}</h2>
        <p class="muted">{t(lang, state.status === 'loading' ? 'outlook.loading' : 'outlook.error')}</p>
        {links}
      </section>
    );
  }
  const { current: c, days, season, past, next, normals, history } = state.outlook;
  const k = wxKind(c.code);
  const seasons = normals?.seasons ?? HISTORY_SEASONS;
  return (
    <section class="panel outlook">
      <h2>{t(lang, 'outlook.title')}</h2>
      <div class="outlook__now">
        <span class="outlook__icon" aria-hidden="true">{WX_ICON[k]}</span>
        <div>
          <p class="outlook__temp">
            <span class="visually-hidden">{`${t(lang, 'outlook.now')}: `}</span>
            {c.tempC === null ? '—' : `${Math.round(c.tempC)} °C`} <span class="outlook__wx">{t(lang, `wx.${k}`)}</span>
          </p>
          <p class="muted">
            {[
              c.feelsC !== null && t(lang, 'outlook.feels', { n: Math.round(c.feelsC) }),
              c.windKmh !== null &&
                (c.windKmh < 1 || c.windFrom === null
                  ? t(lang, 'outlook.calm')
                  : t(lang, 'outlook.wind', { n: Math.round(c.windKmh), dir: t(lang, `dir.${compass(c.windFrom)}`) })),
              c.humidity !== null && t(lang, 'outlook.humidity', { n: Math.round(c.humidity) }),
            ].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>
      {history && resort && today && <SeasonSummary history={history} resort={resort} today={today} lang={lang} />}
      <dl class="compare-row">
        {season && <Compare label={t(lang, 'outlook.seasonSoFar')} value={season.soFarCm} normal={season.normalCm} lang={lang} />}
        <Compare label={t(lang, 'outlook.last14')} value={past.snowCm} normal={past.normalCm} lang={lang} />
        <Compare label={t(lang, 'outlook.next14')} value={next.snowCm} normal={next.normalCm} lang={lang} />
      </dl>
      {history && (history.thisSeason || history.past.length > 0) ? (
        <WinterChart history={history} lang={lang} />
      ) : (
        season && <SeasonChart season={season} seasons={seasons} lang={lang} />
      )}
      <DailySnowChart days={days} lang={lang} />
      <TempChart days={days} lang={lang} />
      <ForecastTable days={days} lang={lang} />
      <p class="muted">{t(lang, 'outlook.note', { n: seasons })}</p>
      {links}
    </section>
  );
}
