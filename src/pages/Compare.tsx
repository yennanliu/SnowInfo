import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { StatusBadge } from '../components/StatusBadge';
import { useCompare } from '../compareContext';
import { dayPass, MAX_COMPARE } from '../data/compare';
import { formatLength, formatYen, loadDetails, type ResortDetails } from '../data/details';
import { busFrom, hubById, HUBS, nearestHub, straightKm } from '../data/hubs';
import { FEATURES, GOOD_FIT } from '../data/profile';
import { SKILL_STAGES } from '../data/skill';
import type { ResortView } from '../filters';
import { seasonSummary } from '../format';
import { displayName, t, type Lang } from '../i18n';
import { resortHref } from '../router';

interface Props {
  views: ResortView[];
  lang: Lang;
  /** Loads a resort's details file; replaced in tests. */
  load?: (id: string) => Promise<ResortDetails | null>;
}

type Row = {
  label: string;
  cells: ComponentChildren[];
  /** Small print under each cell's value. */
  subs?: ComponentChildren[];
  /** Index of the best value in the row, marked for the reader. */
  best?: number | null;
};

const dash = '—';

/** Index of the largest (or smallest) number, when at least two resorts have one and it is not a tie. */
function bestOf(values: (number | null | undefined)[], want: 'max' | 'min'): number | null {
  const known = values.map((v, i) => [v, i] as const).filter((x): x is readonly [number, number] => typeof x[0] === 'number' && Number.isFinite(x[0]));
  if (known.length < 2) return null;
  const sorted = [...known].sort((a, b) => (want === 'max' ? b[0] - a[0] : a[0] - b[0]));
  return sorted[0]![0] === sorted[1]![0] ? null : sorted[0]![1];
}

/** 2 to 4 resorts side by side: snow, size, levels, price and how to get there from a gateway city. */
export function Compare({ views, lang, load = loadDetails }: Props) {
  const { ids, toggle } = useCompare();
  const picked = ids.map((id) => views.find((v) => v.resort.id === id)).filter((v): v is ResortView => Boolean(v));
  const [details, setDetails] = useState<Record<string, ResortDetails | null>>({});
  /** The city the bus and distance rows start from; null follows the resorts picked. */
  const [fromId, setFromId] = useState<string | null>(null);

  const idsKey = ids.join(',');
  useEffect(() => {
    let current = true;
    const missing = idsKey.split(',').filter((id) => id && !(id in details));
    if (missing.length) {
      void Promise.all(missing.map(async (id) => [id, await load(id)] as const)).then((pairs) => {
        if (current) setDetails((d) => ({ ...d, ...Object.fromEntries(pairs) }));
      });
    }
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetch only for a new selection; `details` is what it fills in, and `load` is only swapped in tests.
  }, [idsKey]);

  const others = useMemo(
    () => views.filter((v) => !ids.includes(v.resort.id)).sort((a, b) => displayName(a.resort, lang).primary.localeCompare(displayName(b.resort, lang).primary, lang)),
    [views, ids, lang],
  );

  const picker = ids.length < MAX_COMPARE && (
    <label class="compare__add">
      {t(lang, 'compare.pick')}{' '}
      <select
        value=""
        onChange={(e) => {
          const id = (e.target as HTMLSelectElement).value;
          if (id) toggle(id);
        }}
      >
        <option value="">{t(lang, 'compare.choose')}</option>
        {others.map((v) => (
          <option key={v.resort.id} value={v.resort.id}>{displayName(v.resort, lang).primary}</option>
        ))}
      </select>
    </label>
  );

  if (picked.length === 0) {
    return (
      <section class="compare">
        <h1>{t(lang, 'compare.title')}</h1>
        <p>{t(lang, 'compare.empty', { n: MAX_COMPARE })}</p>
        {picker}
      </section>
    );
  }

  const d = (v: ResortView) => details[v.resort.id];
  const loading = (v: ResortView) => !(v.resort.id in details);
  const fromDetails = (v: ResortView, f: (x: ResortDetails | null) => ComponentChildren) => (loading(v) ? '…' : f(d(v) ?? null));

  const passes = picked.map((v) => dayPass(d(v) ?? null));
  const hub = hubById(fromId) ?? nearestHub(picked.map((v) => v.resort.location));
  const city = lang === 'en' ? hub.name.en : hub.name.zhTW;
  const buses = picked.map((v) => busFrom(d(v)?.bus?.routes, hub));
  const km = picked.map((v) => straightKm(hub, v.resort.location));
  const hasSummit = picked.some((v) => v.conditions?.summit);

  const rows: Row[] = [
    { label: t(lang, 'compare.statusToday'), cells: picked.map((v) => <StatusBadge result={v.status} lang={lang} />) },
    {
      label: t(lang, 'detail.snowDepth'),
      cells: picked.map((v) => (v.conditions ? `${v.conditions.snowDepthCm} cm` : dash)),
      best: bestOf(picked.map((v) => v.conditions?.snowDepthCm), 'max'),
    },
    ...(hasSummit
      ? [{
          label: t(lang, 'compare.summitDepth'),
          cells: picked.map((v) => (v.conditions?.summit ? `${v.conditions.summit.snowDepthCm} cm` : dash)),
          best: bestOf(picked.map((v) => v.conditions?.summit?.snowDepthCm), 'max'),
        }]
      : []),
    {
      label: t(lang, 'detail.snowfall7d'),
      cells: picked.map((v) => (v.conditions ? `${v.conditions.snowfall7dCm} cm` : dash)),
      best: bestOf(picked.map((v) => v.conditions?.snowfall7dCm), 'max'),
    },
    {
      label: t(lang, 'detail.next3d'),
      cells: picked.map((v) => (v.conditions ? `${v.conditions.forecast3dCm} cm` : dash)),
      best: bestOf(picked.map((v) => v.conditions?.forecast3dCm), 'max'),
    },
    { label: t(lang, 'compare.season'), cells: picked.map((v) => seasonSummary(v.resort, lang)) },
    {
      label: t(lang, 'compare.elevation'),
      cells: picked.map((v) => {
        const base = v.resort.elevation?.base ?? v.conditions?.base?.elevationM;
        const top = v.resort.elevation?.top ?? v.conditions?.summit?.elevationM;
        return base !== undefined && top !== undefined ? `${base.toLocaleString('en')}–${top.toLocaleString('en')} m` : top !== undefined ? `${t(lang, 'detail.summit')} ${top.toLocaleString('en')} m` : dash;
      }),
    },
    {
      label: t(lang, 'compare.size'),
      cells: picked.map((v) => {
        const s = v.resort.stats;
        const parts = [
          s?.runs !== undefined ? t(lang, 'compare.runs', { n: s.runs }) : null,
          s?.lifts !== undefined ? t(lang, 'compare.lifts', { n: s.lifts }) : null,
          s?.longestRunKm !== undefined ? t(lang, 'compare.longest', { len: formatLength(s.longestRunKm * 1000) }) : null,
        ].filter(Boolean);
        return parts.length ? parts.join(' · ') : dash;
      }),
      best: bestOf(picked.map((v) => v.resort.stats?.runs), 'max'),
    },
    {
      label: t(lang, 'compare.suits'),
      cells: picked.map((v) => {
        const fit = v.resort.profile?.fit;
        if (!fit) return dash;
        const good = SKILL_STAGES.filter((s) => fit[s] >= GOOD_FIT);
        return good.length ? <ul class="compare__list">{good.map((s) => <li key={s}>{t(lang, `skill.${s}`)}</li>)}</ul> : dash;
      }),
    },
    {
      label: t(lang, 'compare.features'),
      cells: picked.map((v) => {
        const f = FEATURES.filter((x) => v.resort.profile?.features.includes(x));
        return f.length ? <ul class="compare__list">{f.map((x) => <li key={x}>{t(lang, `feature.${x}`)}</li>)}</ul> : dash;
      }),
    },
    {
      label: t(lang, 'compare.dayPass'),
      cells: picked.map((v, i) => fromDetails(v, () => (passes[i] ? formatYen(passes[i].yen) : dash))),
      subs: passes.map((p) => p && (p.season ? t(lang, 'compare.forSeason', { season: p.season }) : t(lang, 'compare.noSeason'))),
      best: bestOf(passes.map((p) => p?.yen), 'min'),
    },
    {
      label: t(lang, 'compare.bus', { city }),
      cells: picked.map((v, i) =>
        fromDetails(v, () => {
          const b = buses[i];
          if (!b) return dash;
          const fare = b.free ? t(lang, 'compare.free') : b.adult ? formatYen(b.adult) : t(lang, 'compare.fareUnknown');
          return `${fare}${b.minutes ? ` · ${t(lang, 'compare.minutes', { n: b.minutes })}` : ''}`;
        })),
      subs: buses.map((b) => b && `${lang === 'en' ? b.from.en : b.from.zhTW}${b.reservation ? ` · ${t(lang, 'compare.reservation')}` : ''}`),
    },
    {
      label: t(lang, 'compare.distance', { city }),
      cells: km.map((n) => `${n} km`),
      best: bestOf(km, 'min'),
    },
    {
      label: t(lang, 'detail.trailMap'),
      cells: picked.map((v) => {
        const m = v.resort.trailMap;
        const href = m?.imageUrl ?? m?.pdfUrl ?? m?.officialPage;
        return href ? <a href={href} target="_blank" rel="noopener">{t(lang, 'compare.open')} <span aria-hidden="true">↗</span></a> : dash;
      }),
    },
  ];

  return (
    <section class="compare">
      <h1>{t(lang, 'compare.title')}</h1>
      <p class="muted">{t(lang, 'compare.intro')}</p>
      <div class="compare__controls">
        {picker}
        <label class="compare__from">
          {t(lang, 'compare.from')}{' '}
          <select value={hub.id} onChange={(e) => setFromId((e.target as HTMLSelectElement).value)}>
            {HUBS.map((h) => <option key={h.id} value={h.id}>{lang === 'en' ? h.name.en : h.name.zhTW}</option>)}
          </select>
        </label>
      </div>
      <div class="table-scroll compare__scroll">
        <table class="compare__table">
          <thead>
            <tr>
              <td />
              {picked.map((v) => {
                const name = displayName(v.resort, lang).primary;
                return (
                  <th key={v.resort.id} scope="col">
                    <a href={resortHref(v.resort.id)}>{name}</a>
                    <button type="button" class="link-button compare__remove" aria-label={`${t(lang, 'compare.remove')}: ${name}`} onClick={() => toggle(v.resort.id)}>
                      {t(lang, 'compare.remove')}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                {row.cells.map((cell, i) => (
                  <td key={picked[i]!.resort.id} class={row.best === i ? 'compare__best' : undefined}>
                    {cell}
                    {row.best === i && <span class="compare__star"><span aria-hidden="true"> ★</span><span class="visually-hidden">{` (${t(lang, 'compare.best')})`}</span></span>}
                    {row.subs?.[i] && <span class="muted compare__sub">{row.subs[i]}</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p class="muted compare__note">{t(lang, 'compare.note')}</p>
    </section>
  );
}
