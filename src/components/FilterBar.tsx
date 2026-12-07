import { useId, useState } from 'preact/hooks';
import { DEFAULT_FILTERS, SORTS, type Filters, type SortKey, type TownOption } from '../filters';
import { prefectureZh, t, type Lang } from '../i18n';
import { REGIONS, SNOW_STATUSES, type Region, type SnowStatus } from '../types';

interface Props {
  filters: Filters;
  onChange: (f: Filters) => void;
  lang: Lang;
  prefectures: string[];
  towns: TownOption[];
}

export function FilterBar({ filters, onChange, lang, prefectures, towns }: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const toggleStatus = (s: SnowStatus) =>
    set({ statuses: filters.statuses.includes(s) ? filters.statuses.filter((x) => x !== s) : [...filters.statuses, s] });
  const active = [filters.regions, filters.prefectures, filters.towns].filter((x) => x.length > 0).length +
    (filters.sort !== DEFAULT_FILTERS.sort ? 1 : 0);
  const prefLabel = (p: string) => (lang === 'zh-TW' && prefectureZh(p)) || p;

  return (
    <div class="filters">
      <div class="filters__top">
        <input
          type="search"
          class="filters__search"
          placeholder={t(lang, 'filters.search')}
          aria-label={t(lang, 'filters.search')}
          enterkeyhint="search"
          value={filters.q}
          onInput={(e) => set({ q: e.currentTarget.value })}
        />
        <button
          type="button"
          class="filters__toggle"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
        >
          {active ? t(lang, 'filters.moreCount', { n: active }) : t(lang, 'filters.more')}
        </button>
      </div>
      <div id={panelId} class={`filters__more${open ? ' filters__more--open' : ''}`}>
        <label>
          <span>{t(lang, 'filters.region')}</span>
          <select
            value={filters.regions[0] ?? ''}
            // A narrower area makes the chosen prefecture and town meaningless; start them over.
            onChange={(e) => set({ regions: e.currentTarget.value ? [e.currentTarget.value as Region] : [], prefectures: [], towns: [] })}
          >
            <option value="">{t(lang, 'filters.all')}</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>{t(lang, `region.${r}`)}</option>
            ))}
          </select>
        </label>
        <label>
          <span>{t(lang, 'filters.prefecture')}</span>
          <select
            value={filters.prefectures[0] ?? ''}
            onChange={(e) => set({ prefectures: e.currentTarget.value ? [e.currentTarget.value] : [], towns: [] })}
          >
            <option value="">{t(lang, 'filters.all')}</option>
            {prefectures.map((p) => (
              <option key={p} value={p}>{prefLabel(p)}</option>
            ))}
          </select>
        </label>
        <label>
          <span>{t(lang, 'filters.town')}</span>
          <select
            value={filters.towns[0] ?? ''}
            onChange={(e) => set({ towns: e.currentTarget.value ? [e.currentTarget.value] : [] })}
          >
            <option value="">{t(lang, 'filters.all')}</option>
            {towns.map((o) => (
              <option key={o.value} value={o.value}>{`${o.label} (${o.count})`}</option>
            ))}
          </select>
        </label>
        <label>
          <span>{t(lang, 'filters.sort')}</span>
          <select value={filters.sort} onChange={(e) => set({ sort: e.currentTarget.value as SortKey })}>
            {SORTS.map((s) => (
              <option key={s} value={s}>{t(lang, `sort.${s}`)}</option>
            ))}
          </select>
        </label>
      </div>
      <div class="filters__chips" role="group" aria-label={t(lang, 'filters.status')}>
        {SNOW_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            class={`chip st--${s}`}
            aria-pressed={filters.statuses.includes(s)}
            onClick={() => toggleStatus(s)}
          >
            {t(lang, `status.${s}`)}
          </button>
        ))}
        <button type="button" class="link-button" onClick={() => onChange(DEFAULT_FILTERS)}>
          {t(lang, 'filters.reset')}
        </button>
      </div>
    </div>
  );
}
