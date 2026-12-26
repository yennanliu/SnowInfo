import { formatLength } from '../data/details';
import type { Difficulty } from '../data/pistes';
import type { Avoid, Plan, Route, RouteStep, Station } from '../data/route';
import type { SkiGraph } from '../data/skiGraph';
import { runLevel } from '../data/trailMap';
import { t, type Lang, type MessageKey } from '../i18n';

export type RouteEnd = 'from' | 'to';

interface Props {
  graph: SkiGraph;
  stations: Station[];
  lang: Lang;
  from: number | null;
  to: number | null;
  avoid: Avoid;
  /** The end the next tap on the map sets, if any. */
  picking: RouteEnd | null;
  /** The route for the chosen ends; null until both are chosen. */
  plan: Plan | null;
  /** Picked routes for this resort that work on its graph, and the one being shown. */
  recommended?: { id: string; title: string; route: Route }[];
  shownRecommended?: string | null;
  onRecommended?: (id: string | null) => void;
  /** A run's name in the reader's language, when the official course list has it. */
  localName: (name: string) => string;
  onEnd: (end: RouteEnd, node: number | null) => void;
  onAvoid: (avoid: Avoid) => void;
  onPicking: (end: RouteEnd | null) => void;
}

const LIFT_KEYS = new Set(['gondola', 'cable_car', 'mixed_lift', 'chair_lift', 'drag_lift', 't-bar', 'j-bar', 'platter', 'rope_tow', 'magic_carpet']);
const liftType = (type: string, lang: Lang) => t(lang, (LIFT_KEYS.has(type) ? `lift.${type}` : 'lift.other') as MessageKey);
const AVOID: { value: Avoid; key: MessageKey }[] = [
  { value: 'none', key: 'route.any' },
  { value: 'advanced', key: 'route.avoidAdvanced' },
  { value: 'beginner', key: 'route.beginnerOnly' },
];

export const minutesText = (lang: Lang, minutes: number) => t(lang, 'route.minutes', { n: Math.max(1, Math.round(minutes)) });

/** The level of a run as the trail map names it; runs with no difficulty in OpenStreetMap say so. */
export function levelText(lang: Lang, d: Difficulty | undefined): string {
  if (!d || d === 'unknown') return t(lang, 'route.levelUnknown');
  const level = runLevel(d);
  return t(lang, level === 'other' ? 'piste.other' : `piste.${level}`);
}

/** What to do on one step, e.g. "Take 北の峰ゴンドラ" or "Ski an unnamed run". */
export function stepTitle(lang: Lang, s: RouteStep, localName: (name: string) => string): string {
  if (s.kind === 'lift') return t(lang, s.down ? 'route.rideDown' : 'route.take', { name: s.name ?? liftType(s.liftType ?? '', lang) });
  if (s.kind === 'walk') return t(lang, 'route.walk', { m: Math.max(5, Math.round(s.lengthM / 5) * 5) });
  if (s.kind === 'connection') return s.name ? t(lang, 'route.ski', { name: localName(s.name) }) : t(lang, 'route.connection');
  return s.name ? t(lang, 'route.ski', { name: localName(s.name) }) : t(lang, 'route.skiUnnamed');
}

/** The small print of a step: level or lift type, length, height and time. */
export function stepMeta(lang: Lang, s: RouteStep): string {
  const height = Math.abs(s.dropM) >= 5 ? t(lang, s.dropM > 0 ? 'route.down' : 'route.up', { m: Math.abs(Math.round(s.dropM)) }) : '';
  const first = s.kind === 'lift' ? liftType(s.liftType ?? '', lang) : s.kind === 'run' ? levelText(lang, s.difficulty) : '';
  const length = s.kind === 'walk' ? '' : formatLength(s.lengthM);
  return [first, length, height, minutesText(lang, s.minutes)].filter(Boolean).join(' · ');
}

/** Start, end and options of the route planner, and the route as a list of steps. */
export function RoutePlanner({
  graph, stations, lang, from, to, avoid, picking, plan, localName, onEnd, onAvoid, onPicking,
  recommended = [], shownRecommended = null, onRecommended,
}: Props) {
  const stationLabel = (s: Station) =>
    t(lang, 'route.station', {
      name: s.name ?? liftType(s.liftType, lang),
      end: t(lang, s.end === 'bottom' ? 'route.bottom' : 'route.top'),
      m: s.heightM,
    });
  // One option per place: a station shared by two lifts is listed under the first.
  const options = stations.filter((s, i) => stations.findIndex((x) => x.node === s.node) === i);
  const endField = (end: RouteEnd, value: number | null) => {
    const onMap = value !== null && !options.some((s) => s.node === value);
    return (
      <div class="route-end">
        <label class="route-end__label" for={`route-${end}`}>{t(lang, end === 'from' ? 'route.from' : 'route.to')}</label>
        <select
          id={`route-${end}`}
          value={value === null ? '' : String(value)}
          onChange={(e) => {
            const v = (e.target as HTMLSelectElement).value;
            onEnd(end, v === '' ? null : Number(v));
          }}
        >
          <option value="">{t(lang, 'route.choose')}</option>
          {onMap && <option value={String(value)}>{t(lang, 'route.mapPoint', { m: graph.nodes[value]?.[2] ?? 0 })}</option>}
          {options.map((s) => <option key={s.node} value={String(s.node)}>{stationLabel(s)}</option>)}
        </select>
        <button type="button" class="chip route-end__pick" aria-pressed={picking === end} onClick={() => onPicking(picking === end ? null : end)}>
          {t(lang, 'route.pickOnMap')}
        </button>
      </div>
    );
  };
  const route = plan?.route ?? null;

  return (
    <div class="route-planner">
      {recommended.length > 0 && (
        <section class="route-rec" aria-labelledby="route-rec-title">
          <h2 id="route-rec-title" class="trail-panel__title">{t(lang, 'route.recommended')}</h2>
          <ul>
            {recommended.map((r) => (
              <li key={r.id}>
                <button type="button" class="route-rec__item" aria-pressed={shownRecommended === r.id} onClick={() => onRecommended?.(shownRecommended === r.id ? null : r.id)}>
                  <span class="route-rec__title">{r.title}</span>
                  <span class="route-rec__meta">{t(lang, 'route.recMeta', { time: minutesText(lang, r.route.minutes), n: r.route.lifts })}</span>
                </button>
              </li>
            ))}
          </ul>
          <h2 class="trail-panel__title">{t(lang, 'route.own')}</h2>
        </section>
      )}
      {endField('from', from)}
      {endField('to', to)}
      {picking && <p class="route-planner__picking" role="status">{t(lang, 'route.picking')}</p>}
      <div class="route-planner__row">
        <div class="route-planner__avoid" role="group" aria-label={t(lang, 'route.option')}>
          {AVOID.map((a) => (
            <button key={a.value} type="button" class="chip" aria-pressed={avoid === a.value} onClick={() => onAvoid(a.value)}>
              {t(lang, a.key)}
            </button>
          ))}
        </div>
        <button
          type="button"
          class="link-button"
          disabled={from === null && to === null}
          onClick={() => {
            onEnd('from', to);
            onEnd('to', from);
          }}
        >
          {t(lang, 'route.swap')}
        </button>
      </div>

      <div class="route-result" aria-live="polite">
        {!plan && <p class="muted">{t(lang, 'route.hint')}</p>}
        {plan && !route && <p class="route-result__none">{t(lang, 'route.none')}</p>}
        {route && route.steps.length === 0 && <p class="muted">{t(lang, 'route.same')}</p>}
        {route && route.steps.length > 0 && (
          <>
            <p class="route-result__summary">
              <strong>{t(lang, 'route.about', { time: minutesText(lang, route.minutes) })}</strong>
              {` · ${formatLength(route.lengthM)} · ${t(lang, 'route.lifts', { n: route.lifts })}`}
              {route.hardest && ` · ${t(lang, 'route.hardest', { level: levelText(lang, route.hardest) })}`}
            </p>
            {plan?.relaxed && <p class="route-result__warn">{t(lang, 'route.relaxed')}</p>}
            {route.unknownRuns && <p class="route-result__warn">{t(lang, 'route.unknown')}</p>}
            <ol class="route-steps" aria-label={t(lang, 'route.steps')}>
              {route.steps.map((s, i) => (
                <li key={i} class={`route-step route-step--${s.kind}${s.kind === 'run' ? ` route-step--${runLevel(s.difficulty ?? 'unknown')}` : ''}`}>
                  <span class="route-step__n" aria-hidden="true">{i + 1}</span>
                  <span class="route-step__text">
                    <span class="route-step__title">{stepTitle(lang, s, localName)}</span>
                    <span class="route-step__meta">{stepMeta(lang, s)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
      <p class="route-planner__note muted">{t(lang, 'route.note')}</p>
    </div>
  );
}
