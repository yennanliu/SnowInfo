/**
 * Runs the AI skill's own helper (the same code an assistant runs) on this
 * site's data, so visitors see what the assistant sees before it answers.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { AuditResult, Feature, FindResult, Level, Sort } from '../../.agents/skills/snowinfo-trip-planner/scripts/snowinfo.mjs';
import { formatYen } from '../data/details';
import { t, type Lang, type MessageKey } from '../i18n';
import { resortHref } from '../router';
import { CopyBlock } from './CopyButton';

type Helper = typeof import('../../.agents/skills/snowinfo-trip-planner/scripts/snowinfo.mjs');

/** Loaded when the demo first runs, so other pages don't carry the helper. */
const loadHelper = (): Promise<Helper> => import('../../.agents/skills/snowinfo-trip-planner/scripts/snowinfo.mjs');

const LEVELS: Level[] = ['firstTimer', 'snowplough', 'sTurns', 'carving', 'steeps', 'expert'];
const FEATURES: Feature[] = ['night', 'powder', 'moguls', 'forest', 'park', 'longRun', 'family', 'gondola', 'bus'];
const SORTS: Sort[] = ['cost', 'distance', 'snow', 'fresh', 'price', 'size'];
export const DEMO_BASES = [
  'sapporo', 'new-chitose', 'otaru', 'niseko', 'furano', 'asahikawa', 'hakodate', 'obihiro', 'kushiro',
  'morioka', 'sendai', 'yamagata', 'tokyo', 'echigo-yuzawa', 'karuizawa', 'nagano', 'hakuba', 'matsumoto', 'kanazawa', 'nagoya', 'osaka', 'hiroshima', 'fukuoka',
] as const;
export type DemoBase = (typeof DEMO_BASES)[number];

export interface DemoQuery {
  from: DemoBase | '';
  date: string;
  levels: Level[];
  features: Feature[];
  sort: Sort;
}

export const DEFAULT_QUERY: DemoQuery = { from: 'sapporo', date: '', levels: ['firstTimer'], features: [], sort: 'cost' };

const toggle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

/** The command an assistant runs for this query. */
export function commandFor(q: DemoQuery): string {
  const parts = ['node scripts/snowinfo.mjs find'];
  if (q.from) parts.push(`--from ${q.from}`);
  if (q.date) parts.push(`--date ${q.date}`);
  if (q.levels.length) parts.push(`--level ${q.levels.join(',')}`);
  if (q.features.length) parts.push(`--feature ${q.features.join(',')}`);
  parts.push(`--sort ${q.sort}`);
  return parts.join(' ');
}

/** A question to paste into an assistant that has the skill, in the reader's language. */
export function promptFor(q: DemoQuery, lang: Lang): string {
  const base = q.from ? t(lang, `ai.base.${q.from}` as MessageKey) : '';
  const levels = q.levels.map((l) => t(lang, `skill.${l}` as MessageKey));
  const features = q.features.map((f) => t(lang, `feature.${f}` as MessageKey));
  const sep = lang === 'en' ? ', ' : '、';
  const bits = [
    base && t(lang, 'ai.prompt.base', { base }),
    q.date && t(lang, 'ai.prompt.date', { date: q.date }),
    levels.length > 0 && t(lang, 'ai.prompt.levels', { levels: levels.join(sep) }),
    features.length > 0 && t(lang, 'ai.prompt.features', { features: features.join(sep) }),
    t(lang, `ai.prompt.sort.${q.sort}` as MessageKey),
  ].filter(Boolean);
  return t(lang, 'ai.prompt.wrap', { ask: bits.join(lang === 'en' ? '; ' : '；') });
}

const GRADE_ICON = { high: '●●●', medium: '●●○', low: '●○○', missing: '○○○' } as const;

export function SkillDemo({ lang, dataUrl, today }: { lang: Lang; dataUrl: string; today?: string }) {
  const [q, setQ] = useState<DemoQuery>(DEFAULT_QUERY);
  const [result, setResult] = useState<{ status: 'loading' } | { status: 'ready'; res: FindResult; md: string } | { status: 'error'; message: string }>({ status: 'loading' });
  const [view, setView] = useState<'table' | 'raw'>('table');
  const [auditOf, setAuditOf] = useState<{ id: string; a: AuditResult | null; md: string } | null>(null);
  const helper = useMemo(() => loadHelper().then((h) => ({ h, load: h.makeLoader(dataUrl, (u) => fetch(u)) })), [dataUrl]);

  useEffect(() => {
    let live = true;
    setResult({ status: 'loading' });
    void helper
      .then(async ({ h, load }) => {
        const opts = {
          ...(q.from ? { from: q.from } : {}), ...(q.date ? { date: q.date } : {}), ...(today ? { today } : {}),
          level: q.levels, feature: q.features, sort: q.sort, limit: 8,
        };
        const res = await h.find(load, opts);
        if (live) setResult({ status: 'ready', res, md: h.findMarkdown(res) });
      })
      .catch((e: unknown) => live && setResult({ status: 'error', message: e instanceof Error ? e.message : String(e) }));
    return () => {
      live = false;
    };
  }, [helper, q, today]);

  const runAudit = (id: string) => {
    if (auditOf?.id === id) return setAuditOf(null);
    setAuditOf({ id, a: null, md: '' });
    void helper.then(async ({ h, load }) => {
      const a = await h.audit(load, id, today ? { today } : {});
      setAuditOf((cur) => (cur?.id === id ? { id, a, md: h.auditMarkdown(a) } : cur));
    });
  };

  const needsBase = (q.sort === 'cost' || q.sort === 'distance') && !q.from;
  const name = (r: FindResult['resorts'][number]) => (lang === 'zh-TW' && r.nameZhTW) || r.name;

  return (
    <div class="demo">
      <div class="demo__controls">
        <label class="pill-select">
          <span>{t(lang, 'ai.demo.from')}</span>
          <select value={q.from} onChange={(e) => setQ({ ...q, from: e.currentTarget.value as DemoBase | '' })}>
            <option value="">{t(lang, 'ai.demo.anywhere')}</option>
            {DEMO_BASES.map((b) => <option key={b} value={b}>{t(lang, `ai.base.${b}` as MessageKey)}</option>)}
          </select>
        </label>
        <label class="pill-select">
          <span>{t(lang, 'ai.demo.date')}</span>
          <input type="date" value={q.date} min="2026-10-01" max="2027-05-31" onInput={(e) => setQ({ ...q, date: e.currentTarget.value })} />
        </label>
        <label class="pill-select">
          <span>{t(lang, 'filters.sort')}</span>
          <select value={q.sort} onChange={(e) => setQ({ ...q, sort: e.currentTarget.value as Sort })}>
            {SORTS.map((s) => <option key={s} value={s}>{t(lang, `ai.sort.${s}` as MessageKey)}</option>)}
          </select>
        </label>
      </div>
      <div class="profile-filters__group" role="group" aria-label={t(lang, 'filters.level')}>
        <span class="profile-filters__label">{t(lang, 'filters.level')}</span>
        <div class="profile-filters__chips">
          {LEVELS.map((l) => (
            <button key={l} type="button" class="chip chip--profile" aria-pressed={q.levels.includes(l)} onClick={() => setQ({ ...q, levels: toggle(q.levels, l) })}>
              {t(lang, `skill.${l}` as MessageKey)}
            </button>
          ))}
        </div>
      </div>
      <div class="profile-filters__group" role="group" aria-label={t(lang, 'filters.features')}>
        <span class="profile-filters__label">{t(lang, 'filters.features')}</span>
        <div class="profile-filters__chips">
          {FEATURES.map((f) => (
            <button key={f} type="button" class="chip chip--profile" aria-pressed={q.features.includes(f)} onClick={() => setQ({ ...q, features: toggle(q.features, f) })}>
              {t(lang, `feature.${f}` as MessageKey)}
            </button>
          ))}
        </div>
      </div>

      <div class="demo__ask">
        <div>
          <h4>{t(lang, 'ai.demo.askTitle')}</h4>
          <CopyBlock text={promptFor(q, lang)} lang={lang} />
        </div>
        <div>
          <h4>{t(lang, 'ai.demo.runsTitle')}</h4>
          <CopyBlock text={commandFor(q)} lang={lang} />
        </div>
      </div>

      <div class="demo__result" aria-live="polite" aria-busy={result.status === 'loading'}>
        <div class="demo__result-head">
          <h4>{t(lang, 'ai.demo.resultTitle')}</h4>
          <div class="segmented" role="group" aria-label={t(lang, 'ai.demo.resultTitle')}>
            <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>{t(lang, 'ai.demo.table')}</button>
            <button type="button" aria-pressed={view === 'raw'} onClick={() => setView('raw')}>{t(lang, 'ai.demo.raw')}</button>
          </div>
        </div>
        {needsBase && <p class="muted">{t(lang, 'ai.demo.needsBase')}</p>}
        {result.status === 'loading' && <p class="muted">{t(lang, 'ai.demo.loading')}</p>}
        {result.status === 'error' && <p class="banner">{t(lang, 'ai.demo.error', { message: result.message })}</p>}
        {result.status === 'ready' && view === 'raw' && <pre class="demo__raw"><code>{result.md}</code></pre>}
        {result.status === 'ready' && view === 'table' && (
          <>
            <p class="muted">{t(lang, 'ai.demo.count', { n: result.res.total, shown: result.res.resorts.length })}</p>
            {result.res.resorts.length === 0 ? (
              <p class="empty">{t(lang, 'list.empty')}</p>
            ) : (
              <div class="table-scroll">
                <table class="demo__table">
                  <thead>
                    <tr>
                      <th scope="col">{t(lang, 'ai.demo.col.resort')}</th>
                      <th scope="col">{t(lang, 'ai.demo.col.status')}</th>
                      <th scope="col">{t(lang, 'ai.demo.col.snow')}</th>
                      {result.res.from && <th scope="col">{t(lang, 'ai.demo.col.km')}</th>}
                      {result.res.from && <th scope="col">{t(lang, 'ai.demo.col.bus')}</th>}
                      <th scope="col">{t(lang, 'ai.demo.col.pass')}</th>
                      <th scope="col">{t(lang, 'ai.demo.col.cost')}</th>
                      <th scope="col"><span class="visually-hidden">{t(lang, 'ai.demo.col.audit')}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.res.resorts.map((r) => (
                      <tr key={r.id}>
                        <th scope="row"><a href={resortHref(r.id)}>{name(r)}</a>{r.onDate && <span class="demo__sub">{r.onDate}</span>}</th>
                        <td>{t(lang, `status.${r.statusToday.status}` as MessageKey)}<span class="demo__sub">{t(lang, r.statusToday.source === 'official' ? 'ai.demo.official' : 'ai.demo.estimated')}</span></td>
                        <td>{r.snowDepthCm == null ? '–' : `${r.snowDepthCm} cm`}<span class="demo__sub">{r.snowfall7dCm == null ? '' : t(lang, 'ai.demo.fresh', { n: Math.round(r.snowfall7dCm) })}</span></td>
                        {result.res.from && <td>{r.km ?? '–'}</td>}
                        {result.res.from && (
                          <td>
                            {r.bus ? (r.bus.free ? t(lang, 'bus.free') : r.bus.adult == null ? '?' : formatYen(r.bus.adult)) : '–'}
                            {r.bus && <span class="demo__sub">{[r.bus.minutes ? t(lang, 'bus.min', { m: r.bus.minutes }) : '', r.bus.package ? t(lang, 'bus.package') : '', r.bus.reservation ? t(lang, 'bus.reservation') : ''].filter(Boolean).join(' · ')}</span>}
                          </td>
                        )}
                        <td>{r.dayPass ? formatYen(r.dayPass.adult) : '–'}{r.dayPass?.season && <span class="demo__sub">{r.dayPass.season}</span>}</td>
                        <td>{r.dayCost ? formatYen(r.dayCost.total) : '–'}{r.dayCost?.includesBus && <span class="demo__sub">{t(lang, 'ai.demo.inclBus')}</span>}</td>
                        <td>
                          <button type="button" class="link-button" aria-expanded={auditOf?.id === r.id} onClick={() => runAudit(r.id)}>
                            {t(lang, 'ai.demo.audit')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
        {auditOf && (
          <div class="demo__audit">
            {!auditOf.a ? (
              <p class="muted">{t(lang, 'ai.demo.loading')}</p>
            ) : view === 'raw' ? (
              <pre class="demo__raw"><code>{auditOf.md}</code></pre>
            ) : (
              <>
                <h4>{t(lang, 'ai.demo.auditTitle', { name: auditOf.a.name, n: auditOf.a.overall })}</h4>
                <ul class="audit-list">
                  {auditOf.a.checks.map((c) => (
                    <li key={c.field} class={`audit-list__item audit-list__item--${c.grade}`}>
                      <span class="audit-list__grade" role="img" aria-label={t(lang, `ai.grade.${c.grade}` as MessageKey)}>{GRADE_ICON[c.grade]}</span>
                      <span class="audit-list__field">{c.field}</span>
                      <span class="audit-list__why">
                        {c.why}
                        {c.source && <> · <a href={c.source} target="_blank" rel="noopener">{t(lang, 'ai.demo.check')}</a></>}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
