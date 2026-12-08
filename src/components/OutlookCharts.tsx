/** The two-week snowfall and temperature charts, and this season since October 1 against normal. */
import type { Outlook, OutlookDay } from '../data/outlook';
import { formatDateFor, t, type Lang } from '../i18n';
import { cm, deg, frame, Grid, Guide, HEIGHT, Legend, line, Readout, useHover, useWidth, type Frame } from './chartKit';

const shortDate = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8))}`;
const dayName = (lang: Lang, d: OutlookDay) => (d.kind === 'today' ? t(lang, 'snow.today') : formatDateFor(lang, d.date));

function XLabels({ days, f }: { days: OutlookDay[]; f: Frame }) {
  const todayI = days.findIndex((x) => x.kind === 'today');
  return (
    <g class="chart__x" aria-hidden="true">
      {days.map((d, i) =>
        d.kind === 'today' || (i % 7 === 0 && Math.abs(i - todayI) > 2) ? (
          <text key={d.date} x={f.x(i)} y={HEIGHT - 6} text-anchor="middle" class={d.kind === 'today' ? 'chart__today-label' : undefined}>
            {d.kind === 'today' ? '▲' : shortDate(d.date)}
          </text>
        ) : null,
      )}
    </g>
  );
}

/** A bar with 2px-rounded top corners standing on the baseline. */
function roundTop(x: number, y: number, w: number, h: number): string {
  const r = Math.min(2, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/** One sentence on the coming days' snow: how much, and the snowiest day. */
export function snowTakeaway(days: OutlookDay[], lang: Lang): string | null {
  const ahead = days.filter((d) => d.kind !== 'past');
  // Nothing to sum up without forecast days after today.
  if (ahead.length < 2) return null;
  const total = ahead.reduce((s, d) => s + (d.snowCm ?? 0), 0);
  const top = ahead.reduce<OutlookDay | null>((best, d) => ((d.snowCm ?? 0) > (best?.snowCm ?? 0) ? d : best), null);
  if (!top || total < 0.5) return t(lang, 'outlook.snowTakeawayNone', { n: ahead.length - 1 });
  return t(lang, 'outlook.snowTakeaway', { n: ahead.length - 1, total: cm(total), day: dayName(lang, top), max: cm(top.snowCm ?? 0) });
}

/** One sentence on the coming days' temperatures: the range of highs, the coldest low and the days below freezing. */
export function tempTakeaway(days: OutlookDay[], lang: Lang): string | null {
  const ahead = days.filter((d) => d.kind !== 'past' && d.tMax !== null && d.tMin !== null);
  if (!ahead.length) return null;
  const highs = ahead.map((d) => d.tMax!);
  const icy = ahead.filter((d) => d.tMax! < 0).length;
  return t(lang, 'outlook.tempTakeaway', {
    lo: deg(Math.min(...highs)), hi: deg(Math.max(...highs)), min: deg(Math.min(...ahead.map((d) => d.tMin!))), icy, n: ahead.length,
  });
}

export function DailySnowChart({ days, lang }: { days: OutlookDay[]; lang: Lang }) {
  const [ref, width] = useWidth();
  const hi = Math.max(10, ...days.map((d) => Math.max(d.snowCm ?? 0, d.normal?.snowCm ?? 0)));
  const f = frame(width, days.length, 0, hi);
  const { active, svgProps } = useHover(f, days.length, days.findIndex((d) => d.kind === 'today'));
  const bw = Math.max(3, f.step * 0.62);
  const hasNormal = days.some((d) => d.normal);
  const normalPts = days.flatMap((d, i): [number, number][] =>
    d.normal ? [[f.x(i) - bw, f.y(d.normal.snowCm)], [f.x(i) + bw, f.y(d.normal.snowCm)]] : [],
  );
  const a = active === null ? null : days[active];
  const readout = a
    ? t(lang, a.normal ? 'outlook.tipSnowNormal' : 'outlook.tipSnow', { day: dayName(lang, a), n: cm(a.snowCm ?? 0), normal: cm(a.normal?.snowCm ?? 0) }) +
      (a.kind === 'forecast' ? ` · ${t(lang, 'outlook.forecast')}` : '')
    : null;
  return (
    <figure class="chart">
      <figcaption class="panel__sub">{t(lang, 'outlook.dailyChart')}</figcaption>
      {snowTakeaway(days, lang) && <p class="chart__takeaway">{snowTakeaway(days, lang)}</p>}
      <div ref={ref} class="chart__box">
        <svg width={width} height={HEIGHT} role="img" aria-label={t(lang, 'outlook.dailyChart')} {...svgProps}>
          <Grid f={f} unit="" />
          <Guide f={f} i={active} />
          {days.map((d, i) => {
            const v = d.snowCm ?? 0;
            return v > 0 ? (
              <path key={d.date} class={`chart__bar chart__bar--${d.kind}${i === active ? ' chart__bar--active' : ''}`} d={roundTop(f.x(i) - bw / 2, f.y(v), bw, f.y(0) - f.y(v))} />
            ) : null;
          })}
          {hasNormal && <path class="chart__normal" d={line(normalPts)} />}
          <XLabels days={days} f={f} />
        </svg>
      </div>
      <Readout text={readout} hint={t(lang, 'outlook.hint')} />
      <Legend
        items={[
          { label: t(lang, 'outlook.observed'), swatch: 'bar' },
          { label: t(lang, 'outlook.forecast'), swatch: 'bar-light' },
          ...(hasNormal ? [{ label: t(lang, 'outlook.normalDaily'), swatch: 'normal' }] : []),
        ]}
      />
    </figure>
  );
}

export function TempChart({ days, lang }: { days: OutlookDay[]; lang: Lang }) {
  const [ref, width] = useWidth();
  const vals = days.flatMap((d) => [d.tMax, d.tMin, d.normal?.tMax ?? null, d.normal?.tMin ?? null]).filter((v): v is number => v !== null);
  const lo = Math.floor(Math.min(...vals, 0) - 1);
  const hi = Math.ceil(Math.max(...vals, 0) + 1);
  const f = frame(width, days.length, lo, hi);
  const { active, svgProps } = useHover(f, days.length, days.findIndex((d) => d.kind === 'today'));
  if (!vals.length) return null;
  const bw = Math.max(3, f.step * 0.42);
  const hasNormal = days.some((d) => d.normal);
  const normal = (k: 'tMax' | 'tMin') => line(days.flatMap((d, i): [number, number][] => (d.normal ? [[f.x(i), f.y(d.normal[k])]] : [])));
  const a = active === null ? null : days[active];
  const readout = a
    ? t(lang, 'outlook.tipTemp', { day: dayName(lang, a), lo: deg(a.tMin), hi: deg(a.tMax) }) +
      (a.normal ? ` · ${t(lang, 'outlook.tipTempNormal', { lo: deg(a.normal.tMin), hi: deg(a.normal.tMax) })}` : '')
    : null;
  const takeaway = tempTakeaway(days, lang);
  return (
    <figure class="chart">
      <figcaption class="panel__sub">{t(lang, 'outlook.tempChart')}</figcaption>
      {takeaway && <p class="chart__takeaway">{takeaway}</p>}
      <div ref={ref} class="chart__box">
        <svg width={width} height={HEIGHT} role="img" aria-label={t(lang, 'outlook.tempChart')} {...svgProps}>
          <Grid f={f} unit="°" />
          <Guide f={f} i={active} />
          {hasNormal && <path class="chart__normal chart__normal--high" d={normal('tMax')} />}
          {hasNormal && <path class="chart__normal chart__normal--low" d={normal('tMin')} />}
          {days.map((d, i) =>
            d.tMax === null || d.tMin === null ? null : (
              <rect
                key={d.date}
                class={`chart__bar chart__bar--temp chart__bar--${d.kind}${i === active ? ' chart__bar--active' : ''}`}
                x={f.x(i) - bw / 2} y={f.y(d.tMax)} width={bw} height={Math.max(2, f.y(d.tMin) - f.y(d.tMax))} rx={Math.min(bw / 2, 3)}
              />
            ),
          )}
          <XLabels days={days} f={f} />
        </svg>
      </div>
      <Readout text={readout} hint={t(lang, 'outlook.hint')} />
      <Legend
        items={[
          { label: t(lang, 'outlook.tempRange'), swatch: 'bar' },
          ...(hasNormal ? [{ label: t(lang, 'outlook.normalHigh'), swatch: 'normal' }, { label: t(lang, 'outlook.normalLow'), swatch: 'normal-low' }] : []),
        ]}
      />
    </figure>
  );
}

/** Snowfall since October 1 against the 10-season normal and range; shown when the November to March history isn't available. */
export function SeasonChart({ season, seasons, lang }: { season: NonNullable<Outlook['season']>; seasons: number; lang: Lang }) {
  const [ref, width] = useWidth();
  const pts = season.cum;
  const hi = Math.max(10, ...pts.map((p) => Math.max(p.max, p.actual ?? 0, p.projected ?? 0)));
  const f = frame(width, pts.length, 0, hi, false);
  const { active, svgProps } = useHover(f, pts.length);
  const band = `${line(pts.map((p, i) => [f.x(i), f.y(p.max)]))}${pts
    .map((p, i) => [f.x(i), f.y(p.min)] as [number, number])
    .reverse()
    .map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`)
    .join('')}Z`;
  const actual = pts.flatMap((p, i): [number, number][] => (p.actual !== undefined ? [[f.x(i), f.y(p.actual)]] : []));
  const projected = pts.flatMap((p, i): [number, number][] => (p.projected !== undefined ? [[f.x(i), f.y(p.projected)]] : []));
  const todayI = actual.length - 1;
  const a = active === null ? null : pts[active];
  return (
    <figure class="chart">
      <figcaption class="panel__sub">{t(lang, 'outlook.seasonChart', { n: seasons })}</figcaption>
      <div ref={ref} class="chart__box">
        <svg width={width} height={HEIGHT} role="img" aria-label={t(lang, 'outlook.seasonChart', { n: seasons })} {...svgProps}>
          <Grid f={f} unit="" />
          <path class="chart__band" d={band} />
          <path class="chart__normal" d={line(pts.map((p, i) => [f.x(i), f.y(p.normal)]))} />
          {projected.length > 1 && <path class="chart__line chart__line--projected" d={line(projected)} />}
          {actual.length > 1 && <path class="chart__line" d={line(actual)} />}
          {todayI >= 0 && <circle class="chart__dot" cx={actual[todayI]![0]} cy={actual[todayI]![1]} r={4} />}
          <Guide f={f} i={active} />
          <g class="chart__x" aria-hidden="true">
            {pts.map((p, i) =>
              p.date.endsWith('-01') ? (
                <text key={p.date} x={f.x(i)} y={HEIGHT - 6} text-anchor="start">{monthLabel(lang, Number(p.date.slice(5, 7)))}</text>
              ) : null,
            )}
          </g>
        </svg>
      </div>
      <Readout
        text={a ? t(lang, 'outlook.tipCum', { day: formatDateFor(lang, a.date), n: cm(a.actual ?? a.projected ?? 0), normal: cm(a.normal) }) : null}
        hint={t(lang, 'outlook.hint')}
      />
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

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Dec" / "12月". */
export const monthLabel = (lang: Lang, m: number) => (lang === 'en' ? MONTHS_EN[m - 1]! : `${m}月`);

