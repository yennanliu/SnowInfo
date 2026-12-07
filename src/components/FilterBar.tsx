import { DEFAULT_FILTERS, SORTS, type Filters, type SortKey } from '../filters';
import { t, type Lang } from '../i18n';
import { REGIONS, SNOW_STATUSES, type Region, type SnowStatus } from '../types';

interface Props {
  filters: Filters;
  onChange: (f: Filters) => void;
  lang: Lang;
  prefectures: string[];
}

export function FilterBar({ filters, onChange, lang, prefectures }: Props) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const toggleStatus = (s: SnowStatus) =>
    set({ statuses: filters.statuses.includes(s) ? filters.statuses.filter((x) => x !== s) : [...filters.statuses, s] });

  return (
    <div class="filters">
      <input
        type="search"
        class="filters__search"
        placeholder={t(lang, 'filters.search')}
        aria-label={t(lang, 'filters.search')}
        value={filters.q}
        onInput={(e) => set({ q: e.currentTarget.value })}
      />
      <label>
        <span>{t(lang, 'filters.region')}</span>
        <select
          value={filters.regions[0] ?? ''}
          onChange={(e) => set({ regions: e.currentTarget.value ? [e.currentTarget.value as Region] : [] })}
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
          onChange={(e) => set({ prefectures: e.currentTarget.value ? [e.currentTarget.value] : [] })}
        >
          <option value="">{t(lang, 'filters.all')}</option>
          {prefectures.map((p) => (
            <option key={p} value={p}>{p}</option>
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
      <div class="filters__chips" role="group" aria-label={t(lang, 'filters.status')}>
        {SNOW_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            class={`chip chip--${s}`}
            aria-pressed={filters.statuses.includes(s)}
            onClick={() => toggleStatus(s)}
          >
            {t(lang, `status.${s}`)}
          </button>
        ))}
      </div>
      <button type="button" class="link-button" onClick={() => onChange(DEFAULT_FILTERS)}>
        {t(lang, 'filters.reset')}
      </button>
    </div>
  );
}
