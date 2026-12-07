import { useEffect, useRef, useState } from 'preact/hooks';
import type { Outlook, OutlookDay } from '../data/outlook';
import { HISTORY_SEASONS } from '../data/outlook';
import { compass, WX_ICON, wxKind } from '../data/weatherCodes';
import { formatDateFor, t, type Lang } from '../i18n';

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

/** 0.4, 3.2, 12, 140: one decimal below 10. */
const cm = (n: number) => (n < 10 ? String(Math.round(n * 10) / 10) : String(Math.round(n)));
const deg = (n: number | null) => (n === null ? '—' : String(Math.round(n)));
const shortDate = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8))}`;

/** Chart width follows its box; a fixed default where there is no layout (tests, old browsers). */
function useWidth(fallback = 640) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => e && e.contentRect.width > 0 && setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

const PAD = { top: 14, right: 8, bottom: 22, left: 34 };
const HEIGHT = 190;

/** Round tick steps for an axis from lo to hi, about four of them. */
function ticks(lo: number, hi: number): number[] {
  const raw = (hi - lo) / 4 || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

interface Frame {
  width: number;
  x: (i: number) => number;
  y: (v: number) => number;
  yTicks: number[];
}

function frame(width: number, n: number, lo: number, hi: number, band = true): Frame {
  const yt = ticks(lo, hi);
  const top = Math.max(hi, yt.at(-1) ?? hi);
  const bottom = Math.min(lo, yt[0] ?? lo);
  const inner = width - PAD.left - PAD.right;
  const step = band ? inner / n : inner / Math.max(1, n - 1);
  return {
    width,
    x: (i) => PAD.left + (band ? step * (i + 0.5) : step * i),
    y: (v) => PAD.top + (1 - (v - bottom) / (top - bottom || 1)) * (HEIGHT - PAD.top - PAD.bottom),
    yTicks: yt,
  };
}

function Grid({ f, unit }: { f: Frame; unit: string }) {
  return (
    <g class="chart__grid" aria-hidden="true">
      {f.yTicks.map((v) => (
        <g key={v}>
          <line x1={PAD.left} x2={f.width - PAD.right} y1={f.y(v)} y2={f.y(v)} class={v === 0 ? 'chart__zero' : undefined} />
          <text x={PAD.left - 6} y={f.y(v)} dy="0.32em" text-anchor="end">{`${v}${unit}`}</text>
        </g>
      ))}
    </g>
  );
}

const line = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');

interface LegendItem {
  label: string;
  swatch: 'bar' | 'bar-light' | 'line' | 'dash' | 'normal' | 'normal-low' | 'band';
}

function Legend({ items }: { items: LegendItem[] }) {
  return (
    <ul class="chart__legend">
      {items.map((it) => (
        <li key={it.label}><span class={`swatch swatch--${it.swatch}`} aria-hidden="true" />{it.label}</li>
      ))}
    </ul>
  );
}

function XLabels({ days, f }: { days: OutlookDay[]; f: Frame }) {
  return (
    <g class="chart__x" aria-hidden="true">
      {days.map((d, i) =>
        d.kind === 'today' || (i % 7 === 0 && Math.abs(i - days.findIndex((x) => x.kind === 'today')) > 2) ? (
          <text key={d.date} x={f.x(i)} y={HEIGHT - 6} text-anchor="middle" class={d.kind === 'today' ? 'chart__today-label' : undefined}>
            {d.kind === 'today' ? '▲' : shortDate(d.date)}
          </text>
        ) : null,
      )}
    </g>
  );
}

function DailySnowChart({ days, lang }: { days: OutlookDay[]; lang: Lang }) {
  const [ref, width] = useWidth();
  const hi = Math.max(10, ...days.map((d) => Math.max(d.snowCm ?? 0, d.normal?.snowCm ?? 0)));
  const f = frame(width, days.length, 0, hi);
  const bw = Math.max(3, ((width - PAD.left - PAD.right) / days.length) * 0.62);
  const hasNormal = days.some((d) => d.normal);
  const normalPts = days.flatMap((d, i): [number, number][] =>
    d.normal ? [[f.x(i) - bw, f.y(d.normal.snowCm)], [f.x(i) + bw, f.y(d.normal.snowCm)]] : [],
  );
  const day = (d: OutlookDay) => (d.kind === 'today' ? t(lang, 'snow.today') : formatDateFor(lang, d.date));
  return (
    <figure class="chart">
      <figcaption class="panel__sub">{t(lang, 'outlook.dailyChart')}</figcaption>
      <div ref={ref} class="chart__box">
        <svg width={width} height={HEIGHT} role="img" aria-label={t(lang, 'outlook.dailyChart')}>
          <Grid f={f} unit="" />
          {days.map((d, i) => {
            const v = d.snowCm ?? 0;
            const tip = d.normal
              ? t(lang, 'outlook.tipSnowNormal', { day: day(d), n: cm(v), normal: cm(d.normal.snowCm) })
              : t(lang, 'outlook.tipSnow', { day: day(d), n: cm(v) });
            const h = f.y(0) - f.y(v);
            return (
              <g key={d.date} class={`chart__day chart__day--${d.kind}`}>
                <title>{tip}</title>
                <rect class="chart__hit" x={f.x(i) - (width - PAD.left - PAD.right) / days.length / 2} y={PAD.top} width={(width - PAD.left - PAD.right) / days.length} height={HEIGHT - PAD.top - PAD.bottom} />
                {v > 0 && <path class="chart__bar" d={roundTop(f.x(i) - bw / 2, f.y(v), bw, h)} />}
              </g>
            );
          })}
          {hasNormal && <path class="chart__normal" d={stepPath(normalPts)} />}
          <XLabels days={days} f={f} />
        </svg>
      </div>
      <Legend
        items={[
          { label: t(lang, 'outlook.observed'), swatch: 'bar' },
          { label: t(lang, 'outlook.forecast'), swatch: 'bar-light' },
          ...(hasNormal ? [{ label: t(lang, 'outlook.normalDaily'), swatch: 'normal' as const }] : []),
        ]}
      />
    </figure>
  );
}

/** A bar with 2px-rounded top corners standing on the baseline. */
function roundTop(x: number, y: number, w: number, h: number): string {
  const r = Math.min(2, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/** Pairs of points (start and end of each day's step) joined into one stepped line. */
const stepPath = (pts: [number, number][]) => line(pts);

function TempChart({ days, lang }: { days: OutlookDay[]; lang: Lang }) {
  const [ref, width] = useWidth();
  const vals = days.flatMap((d) => [d.tMax, d.tMin, d.normal?.tMax ?? null, d.normal?.tMin ?? null]).filter((v): v is number => v !== null);
  if (!vals.length) return null;
  const lo = Math.floor(Math.min(...vals, 0) - 1);
  const hi = Math.ceil(Math.max(...vals, 0) + 1);
  const f = frame(width, days.length, lo, hi);
  const bw = Math.max(3, ((width - PAD.left - PAD.right) / days.length) * 0.42);
  const hasNormal = days.some((d) => d.normal);
  const normal = (k: 'tMax' | 'tMin') =>
    line(days.flatMap((d, i): [number, number][] => (d.normal ? [[f.x(i), f.y(d.normal[k])]] : [])));
  const day = (d: OutlookDay) => (d.kind === 'today' ? t(lang, 'snow.today') : formatDateFor(lang, d.date));
  return (
    <figure class="chart">
      <figcaption class="panel__sub">{t(lang, 'outlook.tempChart')}</figcaption>
      <div ref={ref} class="chart__box">
        <svg width={width} height={HEIGHT} role="img" aria-label={t(lang, 'outlook.tempChart')}>
          <Grid f={f} unit="°" />
          {hasNormal && <path class="chart__normal chart__normal--high" d={normal('tMax')} />}
          {hasNormal && <path class="chart__normal chart__normal--low" d={normal('tMin')} />}
          {days.map((d, i) =>
            d.tMax === null || d.tMin === null ? null : (
              <g key={d.date} class={`chart__day chart__day--${d.kind}`}>
                <title>{t(lang, 'outlook.tipTemp', { day: day(d), lo: deg(d.tMin), hi: deg(d.tMax) })}</title>
                <rect class="chart__hit" x={f.x(i) - (width - PAD.left - PAD.right) / days.length / 2} y={PAD.top} width={(width - PAD.left - PAD.right) / days.length} height={HEIGHT - PAD.top - PAD.bottom} />
                <rect class="chart__bar chart__bar--temp" x={f.x(i) - bw / 2} y={f.y(d.tMax)} width={bw} height={Math.max(2, f.y(d.tMin) - f.y(d.tMax))} rx={Math.min(bw / 2, 3)} />
              </g>
            ),
          )}
          <XLabels days={days} f={f} />
        </svg>
      </div>
      <Legend
        items={[
          { label: t(lang, 'outlook.tempRange'), swatch: 'bar' },
          ...(hasNormal
            ? [{ label: t(lang, 'outlook.normalHigh'), swatch: 'normal' as const }, { label: t(lang, 'outlook.normalLow'), swatch: 'normal-low' as const }]
            : []),
        ]}
      />
    </figure>
  );
}

function SeasonChart({ season, seasons, lang }: { season: NonNullable<Outlook['season']>; seasons: number; lang: Lang }) {
  const [ref, width] = useWidth();
  const pts = season.cum;
  const hi = Math.max(10, ...pts.map((p) => Math.max(p.max, p.actual ?? 0, p.projected ?? 0)));
  const f = frame(width, pts.length, 0, hi, false);
  const band = `${line(pts.map((p, i) => [f.x(i), f.y(p.max)]))}${pts
    .map((p, i) => [f.x(i), f.y(p.min)] as [number, number])
    .reverse()
    .map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`)
    .join('')}Z`;
  const actual = pts.flatMap((p, i): [number, number][] => (p.actual !== undefined ? [[f.x(i), f.y(p.actual)]] : []));
  const projected = pts.flatMap((p, i): [number, number][] => (p.projected !== undefined ? [[f.x(i), f.y(p.projected)]] : []));
  const todayI = actual.length - 1;
  const step = Math.max(1, (width - PAD.left - PAD.right) / Math.max(1, pts.length - 1));
  return (
    <figure class="chart">
      <figcaption class="panel__sub">{t(lang, 'outlook.seasonChart', { n: seasons })}</figcaption>
      <div ref={ref} class="chart__box">
        <svg width={width} height={HEIGHT} role="img" aria-label={t(lang, 'outlook.seasonChart', { n: seasons })}>
          <Grid f={f} unit="" />
          <path class="chart__band" d={band} />
          <path class="chart__normal" d={line(pts.map((p, i) => [f.x(i), f.y(p.normal)]))} />
          {projected.length > 1 && <path class="chart__line chart__line--projected" d={line(projected)} />}
          {actual.length > 1 && <path class="chart__line" d={line(actual)} />}
          {todayI >= 0 && <circle class="chart__dot" cx={actual[todayI]![0]} cy={actual[todayI]![1]} r={4} />}
          <g class="chart__x" aria-hidden="true">
            {pts.map((p, i) =>
              p.date.endsWith('-01') ? (
                <text key={p.date} x={f.x(i)} y={HEIGHT - 6} text-anchor="start">
                  {lang === 'en' ? new Date(`${p.date}T00:00:00Z`).toLocaleDateString('en', { month: 'short', timeZone: 'UTC' }) : `${Number(p.date.slice(5, 7))}月`}
                </text>
              ) : null,
            )}
          </g>
          {pts.map((p, i) => (
            <rect key={p.date} class="chart__hit" x={f.x(i) - step / 2} y={PAD.top} width={step} height={HEIGHT - PAD.top - PAD.bottom}>
              <title>{t(lang, 'outlook.tipCum', { day: formatDateFor(lang, p.date), n: cm(p.actual ?? p.projected ?? 0), normal: cm(p.normal) })}</title>
            </rect>
          ))}
        </svg>
      </div>
      <Legend
        items={[
          { label: t(lang, 'outlook.thisSeason'), swatch: 'line' },
          { label: t(lang, 'outlook.projected'), swatch: 'dash' },
          { label: t(lang, 'outlook.normal'), swatch: 'normal' },
          { label: t(lang, 'outlook.range', { n: seasons }), swatch: 'band' },
        ]}
      />
    </figure>
  );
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
}

/** Current weather, this season and the next two weeks against normal, with official links. */
export function WeatherOutlook({ state, lang, at }: Props) {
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
  const { current: c, days, season, past, next, normals } = state.outlook;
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
      <dl class="compare-row">
        {season && <Compare label={t(lang, 'outlook.seasonSoFar')} value={season.soFarCm} normal={season.normalCm} lang={lang} />}
        <Compare label={t(lang, 'outlook.last14')} value={past.snowCm} normal={past.normalCm} lang={lang} />
        <Compare label={t(lang, 'outlook.next14')} value={next.snowCm} normal={next.normalCm} lang={lang} />
      </dl>
      {season && <SeasonChart season={season} seasons={seasons} lang={lang} />}
      <DailySnowChart days={days} lang={lang} />
      <TempChart days={days} lang={lang} />
      <ForecastTable days={days} lang={lang} />
      <p class="muted">{t(lang, 'outlook.note', { n: seasons })}</p>
      {links}
    </section>
  );
}
