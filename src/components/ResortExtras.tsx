import { useState } from 'preact/hooks';
import {
  ACCESS_KINDS, COURSE_LEVELS, courseSummary, currentSeason, formatLength, formatYen,
  type Access, type AccessKind, type Course, type LiveCam, type Localized, type Tickets,
} from '../data/details';
import { hostOf } from '../format';
import { t, type Lang } from '../i18n';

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
}

export function Courses({ courses, lang, source }: CoursesProps) {
  const [all, setAll] = useState(false);
  const sum = courseSummary(courses);
  const shown = all ? courses : courses.slice(0, COLLAPSED);
  const has = (k: keyof Course) => courses.some((c) => c[k] !== undefined);
  const levels = [...COURSE_LEVELS, 'unknown' as const].filter((l) => sum.byLevel[l] > 0);
  const name = (c: Course) => (lang === 'en' ? c.nameEn ?? c.name : c.name);
  const facts = [
    t(lang, 'detail.coursesCount', { n: sum.count }),
    sum.longestM && t(lang, 'detail.coursesLongest', { len: formatLength(sum.longestM) }),
    sum.steepestDeg && t(lang, 'detail.coursesSteepest', { deg: sum.steepestDeg }),
  ].filter(Boolean);

  return (
    <section class="panel">
      <h2>{t(lang, 'detail.courses')}</h2>
      <p class="courses__facts">{facts.join(' · ')}</p>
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
              <tr key={`${c.name}-${i}`}>
                <th scope="row" lang={lang === 'en' && c.nameEn ? 'en' : 'ja'}>{name(c)}</th>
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
    </section>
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
