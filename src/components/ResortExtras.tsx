import { useState } from 'preact/hooks';
import {
  ACCESS_KINDS, COURSE_LEVELS, courseSummary, currentSeason, formatLength, formatYen, telHref,
  type Access, type AccessKind, type Bus, type Contact, type Course, type SkiArea, type LiveCam, type Localized, type Tickets,
} from '../data/details';
import { hostOf } from '../format';
import { t, type Lang } from '../i18n';
import { Fold } from './Fold';

const text = (l: Localized, lang: Lang) => (lang === 'en' ? l.en : l.zhTW);
const External = ({ href, children }: { href: string; children: preact.ComponentChildren }) => (
  <a href={href} target="_blank" rel="noopener">{children}</a>
);

export function LiveCams({ cams, lang }: { cams: LiveCam[]; lang: Lang }) {
  return (
    <section class="panel">
      <h2>{t(lang, 'detail.liveCams')}</h2>
      <ul class="cams">
        {cams.map((c) => (
          <li key={c.url}>
            <a class="cam" href={c.url} target="_blank" rel="noopener">
              <span class="cam__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M4 6h11a2 2 0 0 1 2 2v1.5l3.4-2.3A1 1 0 0 1 22 8v8a1 1 0 0 1-1.6.8L17 14.5V16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" /></svg>
              </span>
              <span class="cam__label">{text(c.label, lang)}</span>
              <span class="cam__live" aria-hidden="true">LIVE</span>
              <span aria-hidden="true">↗</span>
            </a>
          </li>
        ))}
      </ul>
      <p class="muted">{t(lang, 'detail.liveCamsNote')}</p>
    </section>
  );
}

const COLLAPSED = 10;

interface CoursesProps {
  courses: Course[];
  lang: Lang;
  /** Official page the list came from; none means it was built from OpenStreetMap. */
  source?: string | undefined;
  /** Courses that are drawn on the map and can be shown there. */
  canPick?: (c: Course) => boolean;
  /** Show (or, for the picked course, stop showing) a course on the map. */
  onPick?: (c: Course | null) => void;
  picked?: Course | null;
}

export function Courses({ courses, lang, source, canPick, onPick, picked = null }: CoursesProps) {
  const [all, setAll] = useState(false);
  const sum = courseSummary(courses);
  const shown = all ? courses : courses.slice(0, COLLAPSED);
  const has = (k: keyof Course) => courses.some((c) => c[k] !== undefined);
  const levels = [...COURSE_LEVELS, 'unknown' as const].filter((l) => sum.byLevel[l] > 0);
  const pickable = (c: Course) => Boolean(onPick && canPick?.(c));
  const anyPickable = courses.some(pickable);
  const name = (c: Course) => {
    if (lang === 'en') return <span lang={c.nameEn ? 'en' : 'ja'}>{c.nameEn ?? c.name}</span>;
    if (!c.nameZhTW) return <span lang="ja">{c.name}</span>;
    return (
      <>
        {c.nameZhTW}
        <span class="courses__orig" lang="ja">{c.name}</span>
      </>
    );
  };
  const facts = [
    t(lang, 'detail.coursesCount', { n: sum.count }),
    sum.longestM && t(lang, 'detail.coursesLongest', { len: formatLength(sum.longestM) }),
    sum.steepestDeg && t(lang, 'detail.coursesSteepest', { deg: sum.steepestDeg }),
  ].filter(Boolean);

  return (
    <Fold id="courses" title={t(lang, 'detail.courses')} summary={facts.join(' · ')} lang={lang}>
      <div class="level-bar" aria-hidden="true">
        {levels.map((l) => (
          <span key={l} class={`level-bar__part lv--${l}`} style={{ flexGrow: sum.byLevel[l] }} />
        ))}
      </div>
      <ul class="level-key">
        {levels.map((l) => (
          <li key={l}><span class={`level-dot lv--${l}`} aria-hidden="true" />{`${t(lang, `level.${l}`)} ${sum.byLevel[l]}`}</li>
        ))}
      </ul>
      {anyPickable && <p class="muted courses__hint">{t(lang, 'detail.coursesPick')}</p>}
      <div class="table-scroll" tabIndex={0} role="region" aria-label={t(lang, 'detail.courses')}>
        <table class="courses">
          <thead>
            <tr>
              <th scope="col">{t(lang, 'course.name')}</th>
              <th scope="col">{t(lang, 'course.level')}</th>
              {has('lengthM') && <th scope="col" class="num">{t(lang, 'course.length')}</th>}
              {has('maxSlopeDeg') && <th scope="col" class="num">{t(lang, 'course.maxSlope')}</th>}
              {has('avgSlopeDeg') && <th scope="col" class="num">{t(lang, 'course.avgSlope')}</th>}
              {has('feature') && <th scope="col">{t(lang, 'course.feature')}</th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((c, i) => (
              <tr key={`${c.name}-${i}`} class={picked === c ? 'courses__row--picked' : undefined}>
                <th scope="row">
                  {pickable(c) ? (
                    <button
                      type="button"
                      class="course-pick"
                      aria-pressed={picked === c}
                      title={t(lang, 'detail.coursesShowOnMap')}
                      onClick={() => onPick!(picked === c ? null : c)}
                    >
                      <span class="course-pick__pin" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="14" height="14"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" /></svg>
                      </span>
                      <span>{name(c)}</span>
                    </button>
                  ) : (
                    name(c)
                  )}
                </th>
                <td>
                  <span class={`level lv--${c.level ?? 'unknown'}`}>{t(lang, `level.${c.level ?? 'unknown'}`)}</span>
                </td>
                {has('lengthM') && <td class="num">{c.lengthM ? formatLength(c.lengthM) : '—'}</td>}
                {has('maxSlopeDeg') && <td class="num">{c.maxSlopeDeg ? `${c.maxSlopeDeg}°` : '—'}</td>}
                {has('avgSlopeDeg') && <td class="num">{c.avgSlopeDeg ? `${c.avgSlopeDeg}°` : '—'}</td>}
                {has('feature') && <td class="courses__feature">{c.feature ? text(c.feature, lang) : ''}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {courses.length > COLLAPSED && (
        <button type="button" class="link-button" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t(lang, 'detail.showFewerCourses') : t(lang, 'detail.showAllCourses', { n: courses.length })}
        </button>
      )}
      <p class="muted">
        {source ? (
          <>{t(lang, 'detail.coursesFrom')} <External href={source}>{hostOf(source)}</External></>
        ) : (
          t(lang, 'detail.coursesOsm')
        )}
      </p>
    </Fold>
  );
}

const ACCESS_ICON: Record<AccessKind, string> = { car: '🚗', transit: '🚆', airport: '✈️', parking: '🅿️' };

interface AccessProps {
  access: Access | undefined;
  lang: Lang;
  at: { lat: number; lon: number };
}

export function GettingThere({ access, lang, at }: AccessProps) {
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${at.lat},${at.lon}`;
  return (
    <section class="panel">
      <h2>{t(lang, 'detail.access')}</h2>
      {access && (
        <dl class="access">
          {ACCESS_KINDS.filter((k) => access[k]).map((k) => (
            <div key={k}>
              <dt><span aria-hidden="true">{ACCESS_ICON[k]} </span>{t(lang, `access.${k}`)}</dt>
              <dd>{text(access[k]!, lang)}</dd>
            </div>
          ))}
        </dl>
      )}
      <p>
        <a class="button" href={directions} target="_blank" rel="noopener">
          {t(lang, 'detail.directions')} <span aria-hidden="true">↗</span>
        </a>
      </p>
      {access && (
        <p class="muted">{t(lang, 'detail.source')}: <External href={access.source}>{hostOf(access.source)}</External></p>
      )}
    </section>
  );
}

interface TicketsProps {
  tickets: Tickets;
  lang: Lang;
  /** Today in JST, YYYY-MM-DD, to tell whether the prices are this season's. */
  today: string;
}

const AGES = ['adult', 'child', 'senior'] as const;

export function TicketPrices({ tickets, lang, today }: TicketsProps) {
  const cols = AGES.filter((a) => tickets.rows.some((r) => r[a] !== undefined));
  const season = tickets.season;
  const pretty = (s: string) => s.replace('-', '–');
  return (
    <section class="panel">
      <h2>{t(lang, 'detail.tickets')}</h2>
      {season && <p class="tickets__season">{t(lang, 'tickets.season', { season: pretty(season) })}</p>}
      {season && season < currentSeason(today) && (
        <p class="card__note">{t(lang, 'tickets.oldSeason', { season: pretty(season) })}</p>
      )}
      {!season && <p class="muted">{t(lang, 'tickets.noSeason')}</p>}
      <div class="table-scroll" tabIndex={0} role="region" aria-label={t(lang, 'detail.tickets')}>
        <table class="tickets">
          <thead>
            <tr>
              <th scope="col">{t(lang, 'tickets.ticket')}</th>
              {cols.map((a) => <th key={a} scope="col" class="num">{t(lang, `tickets.${a}`)}</th>)}
            </tr>
          </thead>
          <tbody>
            {tickets.rows.map((r, i) => (
              <tr key={i}>
                <th scope="row">{text(r.label, lang)}</th>
                {cols.map((a) => {
                  const n = r[a];
                  return <td key={a} class="num">{n !== undefined ? formatYen(n) : '—'}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tickets.notes && <p class="muted">{text(tickets.notes, lang)}</p>}
      <p>
        <a class="button button--primary" href={tickets.source} target="_blank" rel="noopener">
          {t(lang, 'tickets.official')} <span aria-hidden="true">↗</span>
        </a>
      </p>
    </section>
  );
}

/** "about 1 h 30 min" */
export function formatMinutes(lang: Lang, minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (!h) return t(lang, 'bus.min', { m });
  return m ? t(lang, 'bus.hMin', { h, m }) : t(lang, 'bus.h', { h });
}

interface BusProps {
  bus: Bus;
  lang: Lang;
  /** Today in JST, YYYY-MM-DD, to tell whether the timetable is this season's. */
  today: string;
}

/** "3 routes · from 1 h 20 min · from ¥1,500": what a closed bus section still tells. Package prices are left out of "from". */
export function busSummary(bus: Bus, lang: Lang): string {
  const n = bus.routes.length;
  const minutes = bus.routes.map((r) => r.minutes).filter((m): m is number => m !== undefined);
  const fares = bus.routes.filter((r) => !r.free && r.fareType !== 'package').map((r) => r.adult).filter((y): y is number => y !== undefined);
  return [
    n === 1 ? t(lang, 'bus.routesOne') : t(lang, 'bus.routes', { n }),
    minutes.length > 0 && t(lang, 'bus.fastest', { time: formatMinutes(lang, Math.min(...minutes)) }),
    bus.routes.some((r) => r.free)
      ? t(lang, 'bus.someFree')
      : fares.length > 0 && t(lang, 'bus.cheapest', { fare: formatYen(Math.min(...fares)) }),
  ].filter(Boolean).join(' · ');
}

export function BusRoutes({ bus, lang, today }: BusProps) {
  const season = bus.season;
  const pretty = (x: string) => x.replace('-', '–');
  const fare = (free: boolean | undefined, n: number | undefined) =>
    free ? t(lang, 'bus.free') : n !== undefined ? formatYen(n) : '—';
  return (
    <Fold id="bus" title={t(lang, 'detail.bus')} summary={busSummary(bus, lang)} lang={lang}>
      {season && <p class="tickets__season">{t(lang, 'bus.season', { season: pretty(season) })}</p>}
      {season && season < currentSeason(today) && (
        <p class="card__note">{t(lang, 'bus.oldSeason', { season: pretty(season) })}</p>
      )}
      <div class="table-scroll" tabIndex={0} role="region" aria-label={t(lang, 'detail.bus')}>
        <table class="bus">
          <thead>
            <tr>
              <th scope="col">{t(lang, 'bus.from')}</th>
              <th scope="col">{t(lang, 'bus.operator')}</th>
              <th scope="col" class="num">{t(lang, 'bus.time')}</th>
              <th scope="col" class="num">{t(lang, 'tickets.adult')}</th>
              <th scope="col" class="num">{t(lang, 'tickets.child')}</th>
            </tr>
          </thead>
          <tbody>
            {bus.routes.map((r, i) => (
              <tr key={i}>
                <th scope="row">
                  {text(r.from, lang)}
                  {r.to && <span class="bus__sub">{t(lang, 'bus.to', { stop: text(r.to, lang) })}</span>}
                  {r.reservation && <span class="bus__tag">{t(lang, 'bus.reservation')}</span>}
                  {r.fareType === 'package' && <span class="bus__tag bus__tag--package">{t(lang, 'bus.package')}</span>}
                  {r.note && <span class="bus__sub">{text(r.note, lang)}</span>}
                </th>
                <td><External href={r.url}>{text(r.operator, lang)}<span aria-hidden="true">↗</span></External></td>
                <td class="num">{r.minutes ? formatMinutes(lang, r.minutes) : '—'}</td>
                <td class="num">{fare(r.free, r.adult)}</td>
                <td class="num">{fare(r.free, r.child)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p class="muted">{t(lang, 'bus.note')}</p>
      <p>
        <a class="button" href={bus.source} target="_blank" rel="noopener">
          {t(lang, 'bus.official')} <span aria-hidden="true">↗</span>
        </a>
      </p>
    </Fold>
  );
}

interface ContactProps {
  contact: Contact;
  lang: Lang;
}

/** Phone, email and enquiry form, as the resort's official site gives them. */
export function ContactPanel({ contact, lang }: ContactProps) {
  return (
    <section class="panel contact">
      <h2>{t(lang, 'contact.title')}</h2>
      <ul class="contact__list">
        {contact.phone && (
          <li>
            <a class="contact__item" href={telHref(contact.phone)}>
              <span class="contact__icon" aria-hidden="true">📞</span>
              <span class="contact__text">
                <span class="contact__label">{t(lang, 'contact.phone')}</span>{' '}
                <span class="contact__value">{contact.phone}</span>
              </span>
            </a>
          </li>
        )}
        {contact.email && (
          <li>
            <a class="contact__item" href={`mailto:${contact.email}`}>
              <span class="contact__icon" aria-hidden="true">✉️</span>
              <span class="contact__text">
                <span class="contact__label">{t(lang, 'contact.email')}</span>{' '}
                <span class="contact__value">{contact.email}</span>
              </span>
            </a>
          </li>
        )}
        {contact.form && (
          <li>
            <a class="contact__item" href={contact.form} target="_blank" rel="noopener">
              <span class="contact__icon" aria-hidden="true">📝</span>
              <span class="contact__text">
                <span class="contact__label">{t(lang, 'contact.form')}</span>{' '}
                <span class="contact__value">{hostOf(contact.form)}</span>
              </span>
              <span aria-hidden="true">↗</span>
            </a>
          </li>
        )}
      </ul>
      <p class="muted">
        {t(lang, 'contact.note')} {t(lang, 'detail.source')}: <External href={contact.source}>{hostOf(contact.source)}</External>
      </p>
    </section>
  );
}

/** "18 areas · 4 zones · 48 lifts · 1,330–2,307 m": what a closed areas section still tells. */
export function areasSummary(areas: SkiArea[], lang: Lang): string {
  const zones = new Set(areas.flatMap((a) => (a.zone ? [a.zone.en] : []))).size;
  const lifts = areas.reduce((n, a) => n + (a.lifts ?? 0), 0);
  const bases = areas.flatMap((a) => (a.baseM ? [a.baseM] : []));
  const tops = areas.flatMap((a) => (a.topM ? [a.topM] : []));
  return [
    t(lang, 'areas.count', { n: areas.length }),
    zones > 1 && t(lang, 'areas.zones', { n: zones }),
    lifts > 0 && t(lang, 'areas.liftsTotal', { n: lifts }),
    bases.length > 0 && tops.length > 0 && `${Math.min(...bases).toLocaleString('en')}–${Math.max(...tops).toLocaleString('en')} m`,
  ].filter(Boolean).join(' · ');
}

/** The areas of a resort that is several ski areas on one ticket, grouped by zone. */
export function SkiAreas({ areas, source, lang }: { areas: SkiArea[]; source?: string | undefined; lang: Lang }) {
  const zones: { zone: SkiArea['zone']; areas: SkiArea[] }[] = [];
  for (const a of areas) {
    const group = zones.find((z) => z.zone?.en === a.zone?.en);
    if (group) group.areas.push(a);
    else zones.push({ zone: a.zone, areas: [a] });
  }
  const name = (a: SkiArea) => {
    const shown = lang === 'en' ? a.nameEn : a.nameZhTW;
    return (
      <>
        <a href={a.url} target="_blank" rel="noopener" lang={shown ? (lang === 'en' ? 'en' : undefined) : 'ja'}>{shown ?? a.name}</a>
        {shown && <span class="courses__orig" lang="ja">{a.name}</span>}
      </>
    );
  };
  return (
    <Fold id="areas" title={t(lang, 'detail.areas')} summary={areasSummary(areas, lang)} lang={lang}>
      <p class="muted">{t(lang, 'areas.intro')}</p>
      {zones.map(({ zone, areas: list }) => (
        <div key={zone?.en ?? ''} class="areas__zone">
          {zone && <h3 class="panel__sub">{text(zone, lang)}</h3>}
          <div class="table-scroll" tabIndex={0} role="region" aria-label={zone ? text(zone, lang) : t(lang, 'detail.areas')}>
            <table class="courses areas">
              <thead>
                <tr>
                  <th scope="col">{t(lang, 'areas.area')}</th>
                  <th scope="col" class="num">{t(lang, 'areas.lifts')}</th>
                  <th scope="col" class="num">{t(lang, 'areas.runs')}</th>
                  <th scope="col" class="num">{t(lang, 'areas.elevation')}</th>
                  <th scope="col" class="num">{t(lang, 'areas.longest')}</th>
                  <th scope="col">{t(lang, 'areas.map')}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.url + a.name}>
                    <th scope="row">
                      {name(a)}
                      {a.note && <span class="areas__note">{text(a.note, lang)}</span>}
                    </th>
                    <td class="num">{a.lifts ?? '—'}</td>
                    <td class="num">{a.runs ?? '—'}</td>
                    <td class="num">{a.baseM && a.topM ? `${a.baseM.toLocaleString('en')}–${a.topM.toLocaleString('en')} m` : '—'}</td>
                    <td class="num">{a.longestM ? formatLength(a.longestM) : '—'}</td>
                    <td>
                      {a.trailMap ? (
                        <External href={a.trailMap}>{t(lang, 'areas.mapLink')}<span aria-hidden="true">↗</span></External>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      {source && (
        <p class="muted">
          {t(lang, 'detail.coursesFrom')} <External href={source}>{hostOf(source)}</External>
        </p>
      )}
    </Fold>
  );
}
