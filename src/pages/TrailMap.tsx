import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ResortMap } from '../components/ResortMap';
import { RoutePlanner, stepTitle, type RouteEnd } from '../components/RoutePlanner';
import { formatLength, loadDetails, type Course, type ResortDetails } from '../data/details';
import { LEGEND, loadPistes, type LatLon, type Lift, type PisteData, type Run } from '../data/pistes';
import { loadRecommended, resolveRecommended, type RecommendedRoute } from '../data/recommended';
import { liftStations, nearestNode, planWithFallback, type Avoid } from '../data/route';
import { loadGraph, type SkiGraph } from '../data/skiGraph';
import { filterRuns, runLevel as runLevelOf, RUN_LEVELS, trailLifts, trailRuns, trailStats, type RunLevel, type TrailRun } from '../data/trailMap';
import type { ResortView } from '../filters';
import { displayName, placeName, t, type Lang } from '../i18n';
import { resortHref } from '../router';
import { SITE_TITLE } from '../site';

interface Props {
  view: ResortView | undefined;
  lang: Lang;
  /** For tests: where runs and course names come from. */
  loaders?: {
    pistes: (id: string) => Promise<PisteData | null>;
    details: (id: string) => Promise<ResortDetails | null>;
    graph?: (id: string) => Promise<SkiGraph | null>;
    recommended?: (id: string) => Promise<RecommendedRoute[]>;
  };
}

type Loaded<T> = { status: 'loading' } | { status: 'ready'; value: T };

const DEFAULT_LOADERS = {
  pistes: (id: string) => loadPistes(id),
  details: (id: string) => loadDetails(id),
  graph: (id: string) => loadGraph(id),
  recommended: (id: string) => loadRecommended().then((all) => all[id] ?? []),
};

/** A tap on the map picks the nearest point of the ski graph within this distance. */
const PICK_REACH_M = 250;

/** A course name in the reader's language, else as mapped. */
const courseName = (run: TrailRun, lang: Lang): string =>
  (lang === 'zh-TW' ? run.course?.nameZhTW : run.course?.nameEn) ?? run.name;

const LIFT_TYPES = [
  'gondola', 'cable_car', 'mixed_lift', 'chair_lift', 'drag_lift', 't-bar', 'j-bar', 'platter', 'rope_tow', 'magic_carpet', 'zip_line',
] as const;
const liftType = (type: string, lang: Lang) =>
  t(lang, (LIFT_TYPES as readonly string[]).includes(type) ? `lift.${type as (typeof LIFT_TYPES)[number]}` : 'lift.other');

/** The full-page trail map: every OpenStreetMap run and lift with its name, a run list to fly to, and totals. */
export function TrailMap({ view, lang, loaders = DEFAULT_LOADERS }: Props) {
  const id = view?.resort.id;
  const [pistes, setPistes] = useState<Loaded<PisteData | null>>({ status: 'loading' });
  const [details, setDetails] = useState<ResortDetails | null>(null);
  // The route planner: only resorts flagged at build time have a ski graph to load.
  const hasGraph = view?.resort.hasRoutes === true;
  const [graph, setGraph] = useState<SkiGraph | null>(null);
  const [picks, setPicks] = useState<RecommendedRoute[]>([]);
  useEffect(() => {
    let current = true;
    setPistes({ status: 'loading' });
    setDetails(null);
    setGraph(null);
    setPicks([]);
    if (id && hasGraph && loaders.graph) void loaders.graph(id).catch(() => null).then((g) => current && setGraph(g));
    if (id && hasGraph && loaders.recommended) void loaders.recommended(id).catch(() => []).then((r) => current && setPicks(r));
    if (id) {
      // A failed load shows the "no runs mapped" message instead of loading forever.
      void loaders.pistes(id).catch(() => null).then((value) => current && setPistes({ status: 'ready', value }));
      void loaders.details(id).catch(() => null).then((d) => current && setDetails(d));
    }
    return () => { current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `loaders` is only swapped in tests; reload when the resort changes.
  }, [id, hasGraph]);

  const name = view ? displayName(view.resort, lang).primary : '';
  useEffect(() => {
    if (!name) return;
    document.title = `${t(lang, 'trail.title', { name })} — SnowInfo`;
    return () => { document.title = SITE_TITLE; };
  }, [name, lang]);

  const data = pistes.status === 'ready' ? pistes.value : null;
  const courses: Course[] = useMemo(() => details?.courses ?? [], [details]);
  const runs = useMemo(() => (data ? trailRuns(data, courses) : []), [data, courses]);
  const lifts = useMemo(() => (data ? trailLifts(data) : []), [data]);
  const stats = useMemo(() => (data ? trailStats(data, runs) : null), [data, runs]);
  // Each mapped piece of a run is written with the run's name in the reader's language.
  const nameByIdx = useMemo(() => {
    const m = new Map<number, string>();
    for (const r of runs) for (const i of r.idx) m.set(i, courseName(r, lang));
    return m;
  }, [runs, lang]);

  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<RunLevel | 'all'>('all');
  const [picked, setPicked] = useState<TrailRun | null>(null);
  useEffect(() => setPicked(null), [id]);
  const shown = useMemo(
    () => filterRuns(runs, query).filter((r) => level === 'all' || r.level === level),
    [runs, query, level],
  );

  const [tab, setTab] = useState<'runs' | 'routes'>('runs');
  const [from, setFrom] = useState<number | null>(null);
  const [to, setTo] = useState<number | null>(null);
  const [avoid, setAvoid] = useState<Avoid>('none');
  const [picking, setPicking] = useState<RouteEnd | null>(null);
  const [shownPick, setShownPick] = useState<string | null>(null);
  useEffect(() => {
    setShownPick(null);
    setTab('runs');
    setFrom(null);
    setTo(null);
    setPicking(null);
  }, [id]);
  const routes = tab === 'routes' && graph !== null;
  const stations = useMemo(() => (graph ? liftStations(graph) : []), [graph]);
  // Recommended routes that still work on this graph; a broken one is left out (validate-data reports it).
  const recommended = useMemo(
    () => (graph ? picks.flatMap((r) => {
      const { route } = resolveRecommended(graph, r);
      return route ? [{ id: r.id, title: lang === 'zh-TW' ? r.title.zhTW : r.title.en, route }] : [];
    }) : []),
    [graph, picks, lang],
  );
  const plan = useMemo(() => {
    const pick = recommended.find((r) => r.id === shownPick);
    if (pick) return { route: pick.route, relaxed: false };
    return graph && from !== null && to !== null ? planWithFallback(graph, from, to, avoid) : null;
  }, [graph, from, to, avoid, recommended, shownPick]);
  // A run's official name in the reader's language, keyed by its name on the map.
  const localName = useMemo(() => {
    const m = new Map(runs.map((r) => [r.name, courseName(r, lang)]));
    return (n: string) => m.get(n) ?? n;
  }, [runs, lang]);
  const steps = useMemo(() => (routes ? plan?.route?.steps ?? [] : []), [routes, plan]);
  const stops = useMemo(() => {
    if (!graph || !routes) return [];
    const at = (node: number): LatLon => [graph.nodes[node]![0], graph.nodes[node]![1]];
    const numbered = steps.map((s, i) => ({ at: at(s.from), label: String(i + 1), title: stepTitle(lang, s, localName) }));
    if (numbered.length || from === null) return numbered;
    // Only a start so far: mark it, so a tap on the map shows where it landed.
    return [{ at: at(from), label: '•', title: t(lang, 'route.startStop') }];
  }, [graph, routes, steps, from, lang, localName]);
  const onPick = (p: LatLon) => {
    if (!graph || !picking) return;
    const node = nearestNode(graph, p, PICK_REACH_M);
    if (node === null) return;
    (picking === 'from' ? setFrom : setTo)(node);
    setShownPick(null);
    // After the start, the next tap sets the end.
    setPicking(picking === 'from' && to === null ? 'to' : null);
  };

  const wrap = useRef<HTMLDivElement>(null);
  const [nativeFull, setNativeFull] = useState(false);
  useEffect(() => {
    const onChange = () => setNativeFull(document.fullscreenElement === wrap.current && Boolean(wrap.current));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  // iPhone Safari has no full-screen API for elements: there the map is fixed over the whole screen instead.
  const hasFullscreenApi = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);
  const [pseudoFull, setPseudoFull] = useState(false);
  useEffect(() => {
    if (!pseudoFull) return;
    const root = document.documentElement;
    root.classList.add('has-pseudo-full'); // stops the page behind from scrolling
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPseudoFull(false);
    window.addEventListener('keydown', onKey);
    return () => {
      root.classList.remove('has-pseudo-full');
      window.removeEventListener('keydown', onKey);
    };
  }, [pseudoFull]);
  const full = nativeFull || pseudoFull;
  const toggleFull = () => {
    if (!hasFullscreenApi) setPseudoFull((f) => !f);
    else if (document.fullscreenElement) void document.exitFullscreen();
    else void wrap.current?.requestFullscreen?.();
  };

  if (!view) {
    return (
      <section class="detail">
        <a href="#/resorts" class="back-link">{t(lang, 'detail.back')}</a>
        <p class="empty">{t(lang, 'detail.notFound')}</p>
      </section>
    );
  }
  const { resort } = view;
  const levelLabel = (l: RunLevel) => t(lang, l === 'other' ? 'piste.other' : `piste.${l}`);
  const runLabel = (r: Run) => {
    const local = nameByIdx.get(data?.runs.indexOf(r) ?? -1);
    return `${local ?? r.name ?? t(lang, 'trail.unnamed')} · ${levelLabel(runLevelOf(r.difficulty))}`;
  };
  const liftLabel = (l: Lift) => l.name ?? t(lang, 'piste.lift');
  const osm = `https://www.openstreetmap.org/#map=15/${resort.location.lat}/${resort.location.lon}`;
  const tm = resort.trailMap;

  return (
    <article class="trail-page">
      <a href={resortHref(resort.id)} class="back-link">{t(lang, 'trail.back', { name })}</a>
      <header class="trail-page__head">
        <h1>{t(lang, 'trail.title', { name })}</h1>
        <p class="muted">{placeName(resort, lang)}</p>
      </header>
      {/* Totals and the level bar sit beside the title on wide screens, below the map on phones (CSS grid areas). */}
      {stats && (
          <dl class="trail-stats">
            <div><dt>{t(lang, 'trail.runs')}</dt><dd>{stats.runs}</dd></div>
            <div><dt>{t(lang, 'trail.lifts')}</dt><dd>{stats.lifts}</dd></div>
            <div><dt>{t(lang, 'trail.totalKm')}</dt><dd>{`${stats.totalKm} km`}</dd></div>
            {stats.longest && (
              <div><dt>{t(lang, 'trail.longest')}</dt><dd>{formatLength(stats.longest.lengthM)}</dd></div>
            )}
          </dl>
      )}

      {stats && stats.totalKm > 0 && (
        <div class="trail-levels-wrap">
        <div class="trail-levels" role="img" aria-label={RUN_LEVELS.map((l) => `${levelLabel(l)} ${stats.kmByLevel[l]} km`).join(', ')}>
          {RUN_LEVELS.filter((l) => stats.kmByLevel[l] > 0).map((l) => (
            <span key={l} class={`trail-levels__bar trail-levels__bar--${l}`} style={{ flexGrow: stats.kmByLevel[l] }}>
              <span>{`${levelLabel(l)} ${stats.kmByLevel[l]} km`}</span>
            </span>
          ))}
        </div>
        {/* On phones the bars are too narrow for their labels: the same figures as a key. */}
        <ul class="trail-levels__key" aria-label={t(lang, 'trail.levelKey')}>
          {RUN_LEVELS.filter((l) => stats.kmByLevel[l] > 0).map((l) => (
            <li key={l}><span class={`trail-levels__dot trail-levels__bar--${l}`} aria-hidden="true" />{`${levelLabel(l)} ${stats.kmByLevel[l]} km`}</li>
          ))}
        </ul>
        </div>
      )}

      <div class={`trail-layout${data ? '' : ' trail-layout--nodata'}`}>
        <div class={`trail-map${pseudoFull ? ' trail-map--pseudo-full' : ''}`} ref={wrap}>
          {picked && !routes && (
            <p class="map-showing trail-map__showing" role="status">
              <span>{t(lang, 'detail.mapShowing', { name: courseName(picked, lang) })}</span>
              <button type="button" class="link-button" onClick={() => setPicked(null)}>{t(lang, 'detail.mapShowAll')}</button>
            </p>
          )}
          <ResortMap
            markers={[]}
            pistes
            pisteData={data}
            pisteNames
            runName={(_, i) => nameByIdx.get(i) ?? ''}
            labelKey={details?.checkedAt ?? ''}
            highlight={routes ? [] : picked?.idx ?? []}
            tilt={routes}
            route={steps}
            stops={stops}
            {...(routes && picking ? { onPick } : {})}
            runLabel={runLabel}
            liftLabel={liftLabel}
            layerNames={{ standard: t(lang, 'map.standard'), photo: t(lang, 'map.photo'), terrain: t(lang, 'map.terrain') }}
            threeD={t(lang, 'map.threeD')}
            center={[resort.location.lat, resort.location.lon]}
            zoom={14}
            label={t(lang, 'trail.title', { name })}
            lang={lang}
            class={full ? 'map--trail map--full' : 'map--trail'}
          />
          <button type="button" class="trail-map__full" aria-pressed={full} onClick={toggleFull}>
            {t(lang, full ? 'trail.exitFull' : 'trail.full')}
          </button>
          <ul class="legend trail-map__legend" aria-label={t(lang, 'detail.runsMap')}>
            {LEGEND.map((k) => (
              <li key={k}><span class={`legend__line legend__line--${k}`} aria-hidden="true" />{t(lang, `piste.${k}`)}</li>
            ))}
          </ul>
        </div>

        {data ? (
          <aside class="trail-panel" aria-label={t(lang, 'trail.runList')}>
            {graph && (
              <div class="segmented trail-tabs" role="group" aria-label={t(lang, 'route.tabs')}>
                <button type="button" aria-pressed={tab === 'runs'} onClick={() => setTab('runs')}>{t(lang, 'route.tabRuns')}</button>
                <button type="button" aria-pressed={tab === 'routes'} onClick={() => setTab('routes')}>{t(lang, 'route.tabRoutes')}</button>
              </div>
            )}
            {routes && graph ? (
              <RoutePlanner
                graph={graph}
                stations={stations}
                lang={lang}
                from={from}
                to={to}
                avoid={avoid}
                picking={picking}
                plan={plan}
                localName={localName}
                recommended={recommended}
                shownRecommended={shownPick}
                onRecommended={setShownPick}
                onEnd={(end, node) => {
                  (end === 'from' ? setFrom : setTo)(node);
                  setShownPick(null);
                }}
                onAvoid={(a) => {
                  setAvoid(a);
                  setShownPick(null);
                }}
                onPicking={setPicking}
              />
            ) : (
            <>
            <input
              type="search"
              class="trail-panel__search"
              aria-label={t(lang, 'trail.findRun')}
              placeholder={t(lang, 'trail.findRun')}
              value={query}
              onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            />
            <div class="trail-panel__levels" role="group" aria-label={t(lang, 'course.level')}>
              {(['all', ...RUN_LEVELS] as const).map((l) => (
                <button key={l} type="button" class={`chip trail-chip trail-chip--${l}`} aria-pressed={level === l} onClick={() => setLevel(l)}>
                  {l === 'all' ? t(lang, 'filters.all') : levelLabel(l)}
                </button>
              ))}
            </div>
            <h2 class="trail-panel__title">{t(lang, 'trail.runList')} <span class="muted">{`(${shown.length})`}</span></h2>
            {shown.length ? (
              <ul class="trail-runs">
                {shown.map((r) => (
                  <li key={r.idx[0]}>
                    <button
                      type="button"
                      class={`trail-run trail-run--${r.level}`}
                      aria-pressed={picked === r}
                      onClick={() => setPicked(picked === r ? null : r)}
                    >
                      <span class="trail-run__bar" aria-hidden="true" />
                      <span class="trail-run__name">
                        {courseName(r, lang)}
                        {courseName(r, lang) !== r.name && <span class="trail-run__local" lang="ja">{r.name}</span>}
                      </span>
                      <span class="trail-run__meta">
                        <span>{levelLabel(r.level)}</span>
                        <span>{formatLength(r.lengthM)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p class="muted">{t(lang, runs.length ? 'trail.noMatch' : 'trail.noNamedRuns')}</p>
            )}
            {lifts.length > 0 && (
              <details class="trail-lifts">
                <summary>{t(lang, 'trail.liftList', { n: lifts.length })}</summary>
                <ul>
                  {lifts.map((l, i) => (
                    <li key={i}>
                      <span class="trail-lifts__name">{l.name ?? liftType(l.type, lang)}</span>
                      <span class="muted">{`${liftType(l.type, lang)} · ${formatLength(l.lengthM)}`}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            </>
            )}
          </aside>
        ) : (
          pistes.status === 'ready' && <p class="trail-panel muted">{t(lang, 'trail.noData')}</p>
        )}
      </div>

      <section class="trail-sources">
        {tm && (
          <p>
            {t(lang, 'trail.official')}{' '}
            {tm.pdfUrl && <a href={tm.pdfUrl} target="_blank" rel="noopener">{t(lang, 'detail.pdfMap')}</a>}
            {tm.pdfUrl && ' · '}
            {tm.imageUrl && !tm.pdfUrl && <a href={tm.imageUrl} target="_blank" rel="noopener">{t(lang, 'trail.officialImage')}</a>}
            {tm.imageUrl && !tm.pdfUrl && ' · '}
            <a href={tm.officialPage} target="_blank" rel="noopener">{t(lang, 'detail.officialMap')}</a>
          </p>
        )}
        <p class="muted">
          {t(lang, 'trail.osmCredit')}{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>{' '}
          (<a href="https://opendatacommons.org/licenses/odbl/" target="_blank" rel="noopener">ODbL</a>) ·{' '}
          <a href={`https://www.opensnowmap.org/?zoom=14&lat=${resort.location.lat}&lon=${resort.location.lon}`} target="_blank" rel="noopener">OpenSnowMap</a>{' '}
          · <a href={osm} target="_blank" rel="noopener">{t(lang, 'trail.improve')}</a>
        </p>
        {graph && (
          <p class="muted">
            {t(lang, 'route.heights')}{' '}
            <a href="https://maps.gsi.go.jp/development/ichiran.html#dem" target="_blank" rel="noopener">国土地理院</a>
          </p>
        )}
      </section>
    </article>
  );
}
