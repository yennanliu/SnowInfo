import { Fragment } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { AlertPanel } from '../components/AlertBanner';
import { markersFor } from '../components/mapMarkers';
import { BusRoutes, ContactPanel, Courses, GettingThere, LiveCams, SkiAreas, TicketPrices } from '../components/ResortExtras';
import { ResortMap } from '../components/ResortMap';
import { SnowChart } from '../components/SnowChart';
import { SnowDepthMeter } from '../components/SnowDepthMeter';
import { LevelWeather } from '../components/LevelWeather';
import { CompareButton } from '../components/CompareButton';
import { DataUpdated } from '../components/DataUpdated';
import { ShareButton } from '../components/ShareButton';
import { SkillFitView } from '../components/SkillFitView';
import { StatusBadge } from '../components/StatusBadge';
import { skillFit } from '../data/skill';
import { countdown } from '../components/SeasonSummary';
import { WeatherOutlook, type OutlookState } from '../components/WeatherOutlook';
import { loadOutlook, type OutlookDeps } from '../data/outlook';
import { coursesFromRuns, loadDetails, runsForCourse, type Course, type ResortDetails } from '../data/details';
import { LEGEND, legendKey, loadPistes, type Lift, type PisteData, type Run } from '../data/pistes';
import type { ResortView } from '../filters';
import { aboutFacts, hostOf, seasonSummary } from '../format';
import { displayName, formatFullDate, placeName, t, type Lang } from '../i18n';
import type { WeatherState } from './ResortList';
import { SITE_TITLE } from '../site';
import { trailMapHref } from '../router';


interface Props {
  view: ResortView | undefined;
  weather: WeatherState;
  lang: Lang;
  /** Today in JST, YYYY-MM-DD. */
  today: string;
  /** Link back to the list, keeping its filters. */
  backHref: string;
  /** How the live outlook is fetched; tests pass their own. */
  outlookDeps?: OutlookDeps;
}

function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const defaultOutlookDeps = (): OutlookDeps => ({ fetchFn: (u) => fetch(u), storage: browserStorage(), now: () => new Date() });

/** The course name a reader of this language sees first. */
const courseName = (c: Course, lang: Lang) => (lang === 'en' ? c.nameEn ?? c.name : c.nameZhTW ?? c.name);

export function ResortDetail({ view, weather, lang, today, backHref, outlookDeps }: Props) {
  const markers = useMemo(() => (view ? markersFor([view], lang) : []), [view, lang]);
  const id = view?.resort.id;
  const [pisteData, setPisteData] = useState<PisteData | null>(null);
  useEffect(() => {
    let current = true;
    setPisteData(null);
    if (id) void loadPistes(id).then((d) => current && setPisteData(d));
    return () => {
      current = false;
    };
  }, [id]);
  const [details, setDetails] = useState<ResortDetails | null>(null);
  useEffect(() => {
    let current = true;
    setDetails(null);
    if (id) void loadDetails(id).then((d) => current && setDetails(d));
    return () => {
      current = false;
    };
  }, [id]);
  // The tab and bookmark title name the resort; the site title comes back on leaving.
  const titleName = view ? displayName(view.resort, lang).primary : null;
  useEffect(() => {
    if (!titleName) return;
    document.title = `${titleName} — SnowInfo`;
    return () => {
      document.title = SITE_TITLE;
    };
  }, [titleName]);
  const lat = view?.resort.location.lat;
  const lon = view?.resort.location.lon;
  const [outlook, setOutlook] = useState<OutlookState>({ status: 'loading' });
  useEffect(() => {
    let current = true;
    setOutlook({ status: 'loading' });
    if (id && lat !== undefined && lon !== undefined) {
      loadOutlook(id, { lat, lon }, today, outlookDeps ?? defaultOutlookDeps()).then(
        (o) => current && setOutlook({ status: 'ready', outlook: o }),
        () => current && setOutlook({ status: 'error' }),
      );
    }
    return () => {
      current = false;
    };
  }, [id, lat, lon, today, outlookDeps]);
  // A course picked in the table, glowing on the map.
  const [picked, setPicked] = useState<Course | null>(null);
  useEffect(() => setPicked(null), [id]);
  const highlight = useMemo(() => (picked && pisteData ? runsForCourse(picked, pisteData.runs) : []), [picked, pisteData]);
  const mapRef = useRef<HTMLDivElement>(null);
  const pick = (c: Course | null) => {
    setPicked(c);
    if (c) mapRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  };
  const canPick = (c: Course) => Boolean(pisteData && runsForCourse(c, pisteData.runs).length);
  const osmCourses = useMemo(() => (pisteData ? coursesFromRuns(pisteData) : []), [pisteData]);
  const back = <a href={backHref} class="back-link">{t(lang, 'detail.back')}</a>;
  if (!view) {
    return (
      <section class="detail">
        {back}
        <p class="empty">{t(lang, 'detail.notFound')}</p>
      </section>
    );
  }

  const { resort, status, conditions, alerts } = view;
  const runLabel = (r: Run) => {
    const k = legendKey(r.difficulty);
    const level = t(lang, k ? `piste.${k}` : 'piste.other');
    return r.name ? `${r.name} · ${level}` : level;
  };
  const liftLabel = (l: Lift) => l.name ?? t(lang, 'piste.lift');
  const name = displayName(resort, lang);
  const others = [resort.name.en, resort.name.ja, resort.name.zhTW].filter(
    (n): n is string => Boolean(n) && n !== name.primary,
  );
  const tm = resort.trailMap;
  const intro = resort.intro ? (lang === 'en' ? resort.intro.en : resort.intro.zhTW) : null;
  const facts = aboutFacts(resort);
  // One link per site, even when several of its pages were used.
  const sources = (resort.factsSource ?? []).filter(
    (url, i, all) => all.findIndex((u) => hostOf(u) === hostOf(url)) === i,
  );
  const fit = skillFit(details?.courses.length ? details.courses : osmCourses);
  const hasAbout = Boolean(intro || facts.length || fit);
  const countdownText = countdown(resort, today, lang);

  return (
    <article class="detail">
      {back}
      <header class="detail__hero">
        <h1>{name.primary}</h1>
        {others.map((n) => (
          <p key={n} class="detail__alt">{n}</p>
        ))}
        <p class="muted">{placeName(resort, lang)}</p>
        <div class="detail__actions">
          <StatusBadge result={status} lang={lang} />
          {resort.links.official && (
            <a class="button button--primary" href={resort.links.official} target="_blank" rel="noopener">
              {t(lang, 'detail.visitOfficial')} <span aria-hidden="true">↗</span>
            </a>
          )}
          <ShareButton id={resort.id} title={`${name.primary} — SnowInfo`} lang={lang} />
          <CompareButton id={resort.id} name={name.primary} lang={lang} />
        </div>
        {status.note && <p class="card__note">{lang === 'en' ? status.note.en : status.note.zhTW}</p>}
        {alerts && alerts.length > 0 && <AlertPanel alerts={alerts} lang={lang} />}
        <DataUpdated
          class="updated--hero"
          weather={weather}
          resortsChecked={resort.checkedAt}
          officialChecked={details?.checkedAt ?? null}
          lang={lang}
        />
      </header>

      <div class="detail__main">
        {conditions ? (
          <section class="panel">
            <h2>{t(lang, 'detail.snowNow')}</h2>
            <dl class="stats">
              <div><dt>{t(lang, 'detail.snowDepth')}</dt><dd>{`${conditions.snowDepthCm} cm`}</dd></div>
              <div><dt>{t(lang, 'detail.snowfall7d')}</dt><dd>{`${conditions.snowfall7dCm} cm`}</dd></div>
              <div><dt>{t(lang, 'detail.next3d')}</dt><dd>{`${conditions.forecast3dCm} cm`}</dd></div>
              {Number.isFinite(conditions.tempC) && (
                <div><dt>{t(lang, 'detail.temp')}</dt><dd>{`${conditions.tempC} °C`}</dd></div>
              )}
            </dl>
            <SnowDepthMeter depthCm={conditions.snowDepthCm} lang={lang} />
            {conditions.base && conditions.summit && (
              <LevelWeather base={conditions.base} summit={conditions.summit} lang={lang} />
            )}
            {conditions.daily.length > 0 && (
              <>
                <h3 class="panel__sub">{t(lang, 'detail.dailySnow')}</h3>
                <SnowChart days={conditions.daily} lang={lang} />
              </>
            )}
            <p class="muted">
              {t(lang, 'detail.forecastNote')}{' '}
              {t(lang, 'detail.fetched', { time: new Date(conditions.fetchedAt).toLocaleString(lang) })}
            </p>
          </section>
        ) : (
          weather.status === 'loading' && (
            // Same shape as the loaded panel, so the page doesn't shift when weather arrives.
            <section class="panel panel--loading" aria-busy="true">
              <h2>{t(lang, 'detail.snowNow')}</h2>
              <dl class="stats">
                <div><dt>{t(lang, 'detail.snowDepth')}</dt><dd>—</dd></div>
                <div><dt>{t(lang, 'detail.snowfall7d')}</dt><dd>—</dd></div>
                <div><dt>{t(lang, 'detail.next3d')}</dt><dd>—</dd></div>
                <div><dt>{t(lang, 'detail.temp')}</dt><dd>—</dd></div>
              </dl>
              <p class="muted">{t(lang, 'weather.loading')}</p>
            </section>
          )
        )}

        <WeatherOutlook state={outlook} lang={lang} at={resort.location} resort={resort} today={today} />

        {details && details.liveCams.length > 0 && <LiveCams cams={details.liveCams} lang={lang} />}

        <section class="panel">
          <h2>{t(lang, 'detail.trailMap')}</h2>
          {tm?.imageUrl && (
            <figure class="trailmap">
              {/* Linked from the resort's site, not copied; tap to open it full size. */}
              <a href={tm.imageUrl} target="_blank" rel="noopener">
                <img
                  class="detail__trailmap"
                  src={tm.imageUrl}
                  alt={t(lang, 'detail.trailMapAlt', { name: name.primary })}
                  // Some resort sites refuse images requested from other sites.
                  referrerpolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                />
              </a>
              <figcaption class="muted">
                {t(lang, 'detail.mapCredit', { site: new URL(tm.officialPage).host })}
              </figcaption>
            </figure>
          )}
          {tm && tm.imageUrl && (
            <p>
              {tm.pdfUrl && <a href={tm.pdfUrl} target="_blank" rel="noopener">{t(lang, 'detail.pdfMap')}</a>}
              {tm.pdfUrl && ' · '}
              <a href={tm.officialPage} target="_blank" rel="noopener">{t(lang, 'detail.officialMap')}</a>
            </p>
          )}
          {tm && !tm.imageUrl && (
            // No picture we can show here: point clearly to where the resort publishes it.
            <div class="trailmap-card">
              <span class="trailmap-card__icon" aria-hidden="true">🗺</span>
              <p class="trailmap-card__text">
                {t(lang, tm.pdfUrl ? 'detail.trailMapPdfOnly' : 'detail.trailMapPageOnly', { site: new URL(tm.officialPage).host })}
              </p>
              <p class="trailmap-card__actions">
                {tm.pdfUrl && (
                  <a class="button button--primary" href={tm.pdfUrl} target="_blank" rel="noopener">
                    {t(lang, 'detail.pdfMap')} <span aria-hidden="true">↗</span>
                  </a>
                )}
                <a class={`button${tm.pdfUrl ? '' : ' button--primary'}`} href={tm.officialPage} target="_blank" rel="noopener">
                  {t(lang, 'detail.officialMap')} <span aria-hidden="true">↗</span>
                </a>
              </p>
            </div>
          )}
          {!tm && <p class="muted">{t(lang, 'detail.trailMapNone')}</p>}
          {tm && <h3 class="panel__sub">{t(lang, 'detail.runsMap')}</h3>}
          <a class="trail-open" href={trailMapHref(resort.id)}>
            <span class="trail-open__icon" aria-hidden="true">⛷</span>
            <span class="trail-open__text">
              <strong>{t(lang, 'trail.open')}</strong>
              <span>{t(lang, 'trail.openHint')}</span>
            </span>
            <span class="trail-open__arrow" aria-hidden="true">→</span>
          </a>
          <div ref={mapRef}>
          {picked && highlight.length > 0 && (
            <p class="map-showing" role="status">
              <span>{t(lang, 'detail.mapShowing', { name: courseName(picked, lang) })}</span>
              <button type="button" class="link-button" onClick={() => setPicked(null)}>{t(lang, 'detail.mapShowAll')}</button>
            </p>
          )}
          <ResortMap
            markers={markers}
            pistes
            pisteData={pisteData}
            highlight={highlight}
            runLabel={runLabel}
            liftLabel={liftLabel}
            layerNames={{ standard: t(lang, 'map.standard'), photo: t(lang, 'map.photo'), terrain: t(lang, 'map.terrain') }}
            threeD={t(lang, 'map.threeD')}
            tapToMove={t(lang, 'map.tapToMove')}
            center={[resort.location.lat, resort.location.lon]}
            zoom={14}
            label={t(lang, 'detail.trailMap')}
            lang={lang}
          />
          </div>
          {pisteData && (
            <ul class="legend" aria-label={t(lang, 'detail.runsMap')}>
              {LEGEND.map((k) => (
                <li key={k}><span class={`legend__line legend__line--${k}`} aria-hidden="true" />{t(lang, `piste.${k}`)}</li>
              ))}
            </ul>
          )}
          <p class="muted">{t(lang, pisteData ? 'detail.pisteNoteOsm' : 'detail.pisteNote')}</p>
        </section>

        {details?.areas && <SkiAreas areas={details.areas} source={details.areasSource} lang={lang} />}

        {details?.courses.length ? (
          <Courses courses={details.courses} lang={lang} source={details.coursesSource} canPick={canPick} onPick={pick} picked={picked} />
        ) : (
          osmCourses.length > 0 && <Courses courses={osmCourses} lang={lang} canPick={canPick} onPick={pick} picked={picked} />
        )}

        {/* Wide table, so it sits in the main column rather than beside "Getting there". */}
        {details?.bus && <BusRoutes bus={details.bus} lang={lang} today={today} />}

        {hasAbout && (
          <section class="panel">
            <h2>{t(lang, 'detail.about')}</h2>
            {intro && <p>{intro}</p>}
            {fit && <SkillFitView fit={fit} lang={lang} />}
            {facts.length > 0 && (
              <dl class="stats">
                {facts.map(([key, value]) => (
                  <div key={key}><dt>{t(lang, key)}</dt><dd>{value}</dd></div>
                ))}
              </dl>
            )}
            {sources.length > 0 && (
              <p class="muted">
                {t(lang, 'detail.factsSource')}{' '}
                {sources.map((url, i) => (
                  <Fragment key={url}>
                    {i > 0 && ' · '}
                    <a href={url} target="_blank" rel="noopener">{hostOf(url)}</a>
                  </Fragment>
                ))}
              </p>
            )}
          </section>
        )}

      </div>

      <aside class="detail__side">
        <section class="panel">
          <h2>{t(lang, 'detail.season')}</h2>
          <p class="detail__big">{seasonSummary(resort, lang)}</p>
          {countdownText && <p>{countdownText}</p>}
          {resort.seasonNote && (
            <p class="muted">
              {t(lang, 'detail.sourceText')} <span lang="en">{resort.seasonNote}</span>
            </p>
          )}
        </section>

        {details?.tickets && <TicketPrices tickets={details.tickets} lang={lang} today={today} />}

        <GettingThere access={details?.access} lang={lang} at={resort.location} />

        {details?.contact && <ContactPanel contact={details.contact} lang={lang} />}

        <section class="panel">
          <h2>{t(lang, 'detail.links')}</h2>
          <ul class="links">
            {resort.links.official && <li><a href={resort.links.official}>{t(lang, 'detail.official')}</a></li>}
            {resort.links.snowjapan && <li><a href={resort.links.snowjapan}>SnowJapan</a></li>}
            {resort.links.navitime && <li><a href={resort.links.navitime}>NAVITIME</a></li>}
          </ul>
          <p class="muted">{t(lang, 'detail.checked', { date: formatFullDate(lang, resort.checkedAt) })}</p>
          {details && (
            <p class="muted">{t(lang, 'detail.officialChecked', { date: formatFullDate(lang, details.checkedAt) })}</p>
          )}
        </section>
      </aside>
    </article>
  );
}
