/**
 * The trip-plans page: every plan published under public/plans/, with its
 * dates, cost, version and status. Each plan opens as its own page.
 */
import { useEffect, useState } from 'preact/hooks';
import { loadPlans, type TripPlan } from '../data/plans';
import type { ResortView } from '../filters';
import { displayName, formatDateFor, formatFullDate, t, type Lang } from '../i18n';
import { AI_PATH, resortHref } from '../router';

interface Props {
  lang: Lang;
  /** Resorts, for their names; the ids are shown until they load. */
  views: ResortView[] | null;
  /** Loads the plan list; replaced in tests. */
  load?: () => Promise<TripPlan[]>;
}

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; plans: TripPlan[] };

const money = (n: number, currency: string) => (currency === 'TWD' ? `NT$${n.toLocaleString('en-US')}` : `${currency} ${n.toLocaleString('en-US')}`);

function PlanCard({ plan, lang, views }: { plan: TripPlan; lang: Lang; views: ResortView[] | null }) {
  const text = (v: { en: string; zhTW: string }) => (lang === 'zh-TW' ? v.zhTW : v.en);
  const href = `./${plan.path}index.html`;
  const c = plan.costPerPerson;
  const over = c.budget !== undefined && c.high > c.budget;
  return (
    <li class="plan">
      <div class="plan__head">
        <h2 class="plan__title"><a href={href}>{text(plan.title)}</a></h2>
        <span class={`plan__status plan__status--${plan.status}`}>{t(lang, `plans.status.${plan.status}`)}</span>
      </div>
      <p class="plan__resorts">
        {plan.resortIds.map((id, i) => {
          const view = views?.find((v) => v.resort.id === id);
          return (
            <span key={id}>
              {i > 0 && ' · '}
              <a href={resortHref(id)}>{view ? displayName(view.resort, lang).primary : id}</a>
            </span>
          );
        })}
      </p>
      <dl class="plan__facts">
        <div class="plan__fact--wide"><dt>{t(lang, 'plans.dates')}</dt><dd>{formatFullDate(lang, plan.start)} – {formatFullDate(lang, plan.end)}<br /><span class="plan__conditions">{t(lang, 'plans.ride', { sport: t(lang, `plans.sport.${plan.sport}`), days: plan.skiDays, from: formatDateFor(lang, plan.skiStart), to: formatDateFor(lang, plan.skiEnd) })}</span>
          <span class="muted"> · {t(lang, plan.sharedRoom ? 'plans.peopleShared' : 'plans.people', { people: plan.people })}</span></dd></div>
        <div class="plan__fact--wide">
          <dt>{t(lang, 'plans.cost')}</dt>
          <dd>
            <span class="plan__num">{money(c.low, c.currency)}–{money(c.high, c.currency).replace(/^NT\$/, '')}</span>
            <br />
            <span class="muted">
              {c.withFlights && t(lang, 'plans.withFlights')}
              {c.budget !== undefined && <>{c.withFlights && ' · '}<span class={over ? 'plan__over' : undefined}>{t(lang, over ? 'plans.budgetOver' : 'plans.budget', { n: money(c.budget, c.currency) })}</span></>}
            </span>
          </dd>
        </div>
        <div><dt>{t(lang, 'plans.base')}</dt><dd>{text(plan.base)}</dd></div>
        <div><dt>{t(lang, 'plans.version')}</dt><dd class="plan__num">v{plan.version}</dd></div>
        <div><dt>{t(lang, 'plans.created')}</dt><dd>{formatFullDate(lang, plan.created)}</dd></div>
        <div><dt>{t(lang, 'plans.updated')}</dt><dd>{formatFullDate(lang, plan.updated)}</dd></div>
      </dl>
      <p class="plan__foot">
        <span class="muted">
          {t(lang, 'plans.checked')} {formatFullDate(lang, plan.checked)} · {t(lang, 'plans.lang', { lang: t(lang, `plans.langName.${plan.lang}`) })}
        </span>
        <a class="plan__open" href={href}>{t(lang, 'plans.open')} →</a>
      </p>
    </li>
  );
}

export function TravelPlans({ lang, views, load = () => loadPlans() }: Props) {
  const [state, setState] = useState<State>({ status: 'loading' });
  useEffect(() => {
    let live = true;
    load()
      .then((plans) => live && setState({ status: 'ready', plans }))
      .catch(() => live && setState({ status: 'error' }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once; `load` is only swapped in tests.
  }, []);

  return (
    <div class="plans">
      <h1>{t(lang, 'plans.title')}</h1>
      <p class="plans__lead">{t(lang, 'plans.lead')}</p>
      {state.status === 'loading' && <p class="muted" role="status">{t(lang, 'plans.loading')}</p>}
      {state.status === 'error' && <p role="alert">{t(lang, 'plans.error')}</p>}
      {state.status === 'ready' && (state.plans.length ? (
        <ul class="plans__list">
          {state.plans.map((plan) => <PlanCard key={plan.id} plan={plan} lang={lang} views={views} />)}
        </ul>
      ) : <p class="muted">{t(lang, 'plans.empty')}</p>)}
      <p><a href={AI_PATH}>{t(lang, 'plans.make')} →</a></p>
    </div>
  );
}
