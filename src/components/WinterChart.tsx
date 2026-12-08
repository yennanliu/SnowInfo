/**
 * November to March, this season against each of the last three and the
 * 10-season normal, with filters: what to show, which seasons and which months.
 */
import { useState } from 'preact/hooks';
import {
  METRICS, MONTH_START, monthAt, normalFor, projectedCumulative, seriesFor, WINDOW_DAYS, WINDOW_MONTHS, windowDate,
  type Metric, type SeasonHistory, type SeasonSeries, type WindowMonth,
} from '../data/seasonHistory';
import { formatDateFor, t, type Lang } from '../i18n';
import { cm, deg, frame, gappedLine, Grid, Guide, HEIGHT, Readout, useHover, useWidth } from './chartKit';
import { monthLabel } from './OutlookCharts';

/** "2025-26". */
export const seasonLabel = (y: number) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;

/** Room on the right for the season names at the ends of the lines. */
const LABEL_ROOM = 46;

interface Line {
  key: string;
  label: string;
  /** Short name at the end of the line. */
  short: string;
  /** CSS class: the series colour follows the season, not its place in the list. */
  cls: string;
  vals: (number | null)[];
}

const fmt = (metric: Metric, v: number) => (metric === 'temp' ? `${deg(v)} °C` : `${cm(v)} cm`);

/** Labels at the ends of lines, pushed apart so they don't overlap. */
function endLabels(ends: { key: string; y: number; text: string; cls: string }[], minGap = 11) {
  const sorted = [...ends].sort((a, b) => a.y - b.y);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i]!.y - sorted[i - 1]!.y < minGap) sorted[i]!.y = sorted[i - 1]!.y + minGap;
  }
  return sorted;
}

/** The monthly figure a table cell shows: snowfall for the snow views, the mean for depth and temperature. */
function monthValue(metric: Metric, s: SeasonSeries | { snowCm: number[]; tMeanC: number[] }, m: WindowMonth): number | null {
  const from = MONTH_START[m];
  const to = m === 3 ? WINDOW_DAYS : MONTH_START[WINDOW_MONTHS[WINDOW_MONTHS.indexOf(m) + 1]!];
  const xs = (metric === 'depth' ? ('depthCm' in s ? s.depthCm : []) : metric === 'temp' ? s.tMeanC : s.snowCm).slice(from, to);
  const vals = xs.filter((v): v is number => v !== null);
  if (!vals.length) return null;
  const sum = vals.reduce((a, b) => a + b, 0);
  return metric === 'cumulative' || metric === 'weekly' ? sum : sum / vals.length;
}

export function WinterChart({ history, lang }: { history: SeasonHistory; lang: Lang }) {
  const { thisSeason, past, normal, todayIndex } = history;
  const hasDepth = [thisSeason, ...past].some((s) => s?.depthCm.some((v) => v !== null));
  const [metric, setMetric] = useState<Metric>('cumulative');
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [from, setFrom] = useState<WindowMonth>(11);
  const [to, setTo] = useState<WindowMonth>(3);
  const [table, setTable] = useState(false);
  const [ref, width] = useWidth();

  const all: Line[] = [
    ...(thisSeason ? [{ key: 'this', label: t(lang, 'winter.thisSeason', { s: seasonLabel(thisSeason.startYear) }), short: seasonLabel(thisSeason.startYear).slice(2), cls: 'winter__s1', vals: seriesFor(metric, thisSeason) }] : []),
    ...past.map((s, k) => ({ key: String(s.startYear), label: seasonLabel(s.startYear), short: seasonLabel(s.startYear).slice(2), cls: `winter__s${k + 2}`, vals: seriesFor(metric, s) })),
  ];
  const normalVals = normal ? normalFor(metric, normal) : null;
  if (normal && normalVals) {
    all.push({ key: 'normal', label: t(lang, 'winter.normal', { n: normal.seasons }), short: t(lang, 'winter.normalShort'), cls: 'winter__normal', vals: normalVals });
  }
  const shown = all.filter((l) => !hidden.has(l.key));
  const projected = metric === 'cumulative' && !hidden.has('this') ? projectedCumulative(history) : null;

  const lo = MONTH_START[from];
  const hi = to === 3 ? WINDOW_DAYS - 1 : MONTH_START[WINDOW_MONTHS[WINDOW_MONTHS.indexOf(to) + 1]!] - 1;
  const n = hi - lo + 1;
  const cut = (xs: (number | null)[]) => xs.slice(lo, hi + 1);
  const vals = [...shown.flatMap((l) => cut(l.vals)), ...(projected ? cut(projected) : [])].filter((v): v is number => v !== null);
  const yLo = metric === 'temp' ? Math.floor(Math.min(0, ...vals) - 1) : 0;
  const yHi = metric === 'temp' ? Math.ceil(Math.max(0, ...vals) + 1) : Math.max(10, ...vals);
  const f = frame(width, n, yLo, yHi, false, LABEL_ROOM);
  const { active, svgProps } = useHover(f, n, todayIndex !== null && todayIndex >= lo && todayIndex <= hi ? todayIndex - lo : null);
  const unit = metric === 'temp' ? '°' : '';

  const ends = endLabels(
    shown.flatMap((l) => {
      const c = cut(l.vals);
      const last = c.reduce<number>((at, v, i) => (v === null ? at : i), -1);
      return last < 0 ? [] : [{ key: l.key, y: f.y(c[last]!), text: l.short, cls: l.cls }];
    }),
  );
  const toggle = (key: string) => {
    const next = new Set(hidden);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setHidden(next);
  };
  const pickFrom = (m: WindowMonth) => {
    setFrom(m);
    if (WINDOW_MONTHS.indexOf(m) > WINDOW_MONTHS.indexOf(to)) setTo(m);
  };
  const pickTo = (m: WindowMonth) => {
    setTo(m);
    if (WINDOW_MONTHS.indexOf(m) < WINDOW_MONTHS.indexOf(from)) setFrom(m);
  };

  const a = active === null ? null : lo + active;
  const readout =
    a === null
      ? null
      : [
          formatDateFor(lang, windowDate(thisSeason?.startYear ?? (past[0]?.startYear ?? 0) + 1, a)),
          ...shown.flatMap((l) => (l.vals[a] === null || l.vals[a] === undefined ? [] : [`${l.label} ${fmt(metric, l.vals[a]!)}`])),
          ...(projected && projected[a] !== null && (todayIndex === null || a > todayIndex) ? [`${t(lang, 'outlook.projected')} ${fmt(metric, projected[a]!)}`] : []),
        ].join(' · ');
  const months = WINDOW_MONTHS.slice(WINDOW_MONTHS.indexOf(from), WINDOW_MONTHS.indexOf(to) + 1);
  const title = t(lang, `winter.title.${metric}`);

  return (
    <figure class="chart winter">
      <figcaption class="panel__sub">{t(lang, 'winter.caption', { n: past.length })}</figcaption>
      <div class="winter__filters">
        <div class="seg" role="group" aria-label={t(lang, 'winter.show')}>
          {METRICS.map((m) => (
            <button
              key={m} type="button" class="seg__btn" aria-pressed={metric === m} disabled={m === 'depth' && !hasDepth}
              onClick={() => setMetric(m)}
            >
              {t(lang, `winter.metric.${m}`)}
            </button>
          ))}
        </div>
        <fieldset class="winter__seasons">
          <legend class="visually-hidden">{t(lang, 'winter.seasons')}</legend>
          {all.map((l) => (
            <label key={l.key} class="chip">
              <input type="checkbox" checked={!hidden.has(l.key)} onChange={() => toggle(l.key)} />
              <span class={`swatch swatch--line ${l.cls}`} aria-hidden="true" />
              {l.label}
            </label>
          ))}
        </fieldset>
        <div class="winter__months">
          <label>
            {t(lang, 'winter.from')}{' '}
            <select value={from} onChange={(e) => pickFrom(Number(e.currentTarget.value) as WindowMonth)}>
              {WINDOW_MONTHS.map((m) => <option key={m} value={m}>{monthLabel(lang, m)}</option>)}
            </select>
          </label>
          <label>
            {t(lang, 'winter.to')}{' '}
            <select value={to} onChange={(e) => pickTo(Number(e.currentTarget.value) as WindowMonth)}>
              {WINDOW_MONTHS.map((m) => <option key={m} value={m}>{monthLabel(lang, m)}</option>)}
            </select>
          </label>
        </div>
      </div>
      <p class="chart__takeaway">{title}</p>
      <div ref={ref} class="chart__box">
        <svg width={width} height={HEIGHT} role="img" aria-label={`${title}, ${monthLabel(lang, from)}–${monthLabel(lang, to)}`} {...svgProps}>
          <Grid f={f} unit={unit} />
          <g class="chart__x" aria-hidden="true">
            {Array.from({ length: n }, (_, i) => lo + i).map((d) =>
              WINDOW_MONTHS.some((m) => MONTH_START[m] === d) ? (
                <text key={d} x={f.x(d - lo)} y={HEIGHT - 6} text-anchor="start">{monthLabel(lang, monthAt(d))}</text>
              ) : null,
            )}
          </g>
          {todayIndex !== null && todayIndex >= lo && todayIndex <= hi && (
            <line class="winter__today" x1={f.x(todayIndex - lo)} x2={f.x(todayIndex - lo)} y1={14} y2={HEIGHT - 22} aria-hidden="true" />
          )}
          {/* Oldest first, so this season is drawn on top. */}
          {[...shown].reverse().map((l) => (
            <path key={l.key} class={`winter__line ${l.cls}`} d={gappedLine(cut(l.vals), f)} />
          ))}
          {projected && <path class="winter__line winter__s1 winter__line--projected" d={gappedLine(cut(projected), f)} />}
          <Guide f={f} i={active} />
          {active !== null &&
            shown.map((l) => {
              const v = l.vals[lo + active];
              return v === null || v === undefined ? null : <circle key={l.key} class={`winter__dot ${l.cls}`} cx={f.x(active)} cy={f.y(v)} r={4} />;
            })}
          <g class="winter__ends" aria-hidden="true">
            {ends.map((e) => (
              <text key={e.key} x={f.x(n - 1) + 6} y={e.y} dy="0.32em">{e.text}</text>
            ))}
          </g>
        </svg>
      </div>
      <Readout text={readout} hint={t(lang, 'outlook.hint')} />
      {metric === 'depth' && <p class="muted winter__note">{t(lang, 'winter.depthNote')}</p>}
      <button type="button" class="link-button" aria-expanded={table} onClick={() => setTable(!table)}>
        {table ? t(lang, 'outlook.hideTable') : t(lang, 'winter.showTable')}
      </button>
      {table && (
        <div class="table-scroll" tabIndex={0} role="region" aria-label={t(lang, `winter.table.${metric}`)}>
          <table class="forecast">
            <caption class="visually-hidden">{t(lang, `winter.table.${metric}`)}</caption>
            <thead>
              <tr>
                <th scope="col">{t(lang, 'winter.season')}</th>
                {months.map((m) => <th key={m} scope="col" class="num">{monthLabel(lang, m)}</th>)}
              </tr>
            </thead>
            <tbody>
              {[...(thisSeason ? [{ label: all[0]!.label, s: thisSeason as SeasonSeries | { snowCm: number[]; tMeanC: number[] } }] : []),
                ...past.map((s) => ({ label: seasonLabel(s.startYear), s })),
                ...(normal && metric !== 'depth' ? [{ label: t(lang, 'winter.normal', { n: normal.seasons }), s: normal }] : []),
              ].map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  {months.map((m) => {
                    const v = monthValue(metric, row.s, m);
                    return <td key={m} class="num">{v === null ? '—' : fmt(metric, v)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}
