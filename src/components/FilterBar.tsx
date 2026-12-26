import { useId, useState } from 'preact/hooks';
import { activeTokens, DEFAULT_FILTERS, FRESH_SNOW_CM, SORTS, type Filters, type ProfileCounts, type SortKey, type TownOption } from '../filters';
import { prefectureZh, t, type Lang } from '../i18n';
import { REGIONS, SNOW_STATUSES, type Region, type SnowStatus } from '../types';
import { ProfileFilters } from './ProfileFilters';

interface Props {
  filters: Filters;
  onChange: (f: Filters) => void;
  lang: Lang;
  prefectures: string[];
  towns: TownOption[];
  /** Resorts each status chip would show, given the other filters. */
  counts?: Record<SnowStatus, number>;
  /** Resort names offered while typing in the search box. */
  suggestions?: string[];
  /** Resorts each level and feature chip would leave; without it the level and feature panel is hidden. */
  profileCounts?: ProfileCounts;
}

export function FilterBar({ filters, onChange, lang, prefectures, towns, counts, suggestions = [], profileCounts }: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const listId = useId();
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const toggleStatus = (s: SnowStatus) =>
    set({ statuses: filters.statuses.includes(s) ? filters.statuses.filter((x) => x !== s) : [...filters.statuses, s] });
  const active = [filters.regions, filters.prefectures, filters.towns].filter((x) => x.length > 0).length +
    (filters.sort !== DEFAULT_FILTERS.sort ? 1 : 0);
  const prefLabel = (p: string) => (lang === 'zh-TW' && prefectureZh(p)) || p;
  const tokens = activeTokens(filters, lang, towns);
  const freshHint = t(lang, 'filters.freshHint', { n: FRESH_SNOW_CM });

  return (
    <div class="filters">
      <div class="filters__top">
        <div class="filters__search-wrap">
          <svg class="filters__search-icon" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2" />
            <path d="M13 13l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
          <input
            type="search"
            class="filters__search"
            placeholder={t(lang, 'filters.search')}
            aria-label={t(lang, 'filters.search')}
            enterkeyhint="search"
            autocomplete="off"
            list={listId}
            value={filters.q}
            onInput={(e) => set({ q: e.currentTarget.value })}
          />
          {filters.q && (
            <button
              type="button"
              class="filters__clear"
              aria-label={t(lang, 'filters.clearSearch')}
              onClick={() => set({ q: '' })}
            >
              <span aria-hidden="true">×</span>
            </button>
          )}
          <datalist id={listId} aria-label={t(lang, 'filters.suggestions')}>
            {suggestions.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </div>
        <button
          type="button"
          class={`filters__toggle${active ? ' filters__toggle--on' : ''}`}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
        >
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
            <path d="M3 5h14M6 10h8M9 15h2" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
          {active ? t(lang, 'filters.moreCount', { n: active }) : t(lang, 'filters.more')}
        </button>
      </div>

      <div id={panelId} class={`filters__more${open ? ' filters__more--open' : ''}`}>
        <label class="pill-select">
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
        <label class="pill-select">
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
        <label class="pill-select">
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
        <label class="pill-select">
          <span>{t(lang, 'filters.sort')}</span>
          <select value={filters.sort} onChange={(e) => set({ sort: e.currentTarget.value as SortKey })}>
            {SORTS.map((s) => (
              <option key={s} value={s}>{t(lang, `sort.${s}`)}</option>
            ))}
          </select>
        </label>
      </div>

      <div class="filters__chips" role="group" aria-label={t(lang, 'filters.status')}>
        {SNOW_STATUSES.map((s) => {
          const n = counts?.[s];
          const label = t(lang, `status.${s}`);
          return (
            <button
              key={s}
              type="button"
              class={`chip st--${s}${n === 0 ? ' chip--empty' : ''}`}
              aria-pressed={filters.statuses.includes(s)}
              onClick={() => toggleStatus(s)}
            >
              <span class="chip__dot" aria-hidden="true" />
              {label}
              {n !== undefined && (
                <>
                  <span class="chip__count" aria-hidden="true">{n}</span>
                  <span class="visually-hidden">{` (${n})`}</span>
                </>
              )}
            </button>
          );
        })}
        <span class="filters__divider" aria-hidden="true" />
        <button
          type="button"
          class="chip chip--fresh"
          aria-pressed={filters.fresh}
          title={freshHint}
          aria-label={`${t(lang, 'filters.fresh')} (${freshHint})`}
          onClick={() => set({ fresh: !filters.fresh })}
        >
          <span aria-hidden="true">❄</span>
          {t(lang, 'filters.fresh')}
        </button>
        <button
          type="button"
          class="chip chip--routes"
          aria-pressed={filters.routes}
          title={t(lang, 'filters.routesHint')}
          aria-label={`${t(lang, 'filters.routes')} (${t(lang, 'filters.routesHint')})`}
          onClick={() => set({ routes: !filters.routes })}
        >
          {t(lang, 'filters.routes')}
        </button>
      </div>

      {profileCounts && <ProfileFilters filters={filters} onChange={onChange} counts={profileCounts} lang={lang} />}

      {tokens.length > 0 && (
        <div class="filters__tokens" role="group" aria-label={t(lang, 'filters.active')}>
          {tokens.map((tok) => (
            <span key={tok.key} class="token">
              {tok.label}
              <button
                type="button"
                class="token__remove"
                aria-label={t(lang, 'filters.remove', { name: tok.label })}
                onClick={() => onChange(tok.remove(filters))}
              >
                <span aria-hidden="true">×</span>
              </button>
            </span>
          ))}
          <button
            type="button"
            class="link-button"
            // Sort and view arrange the results rather than narrowing them, so they stay.
            onClick={() => onChange({ ...DEFAULT_FILTERS, sort: filters.sort, view: filters.view })}
          >
            {t(lang, 'filters.clearAll')}
          </button>
        </div>
      )}
    </div>
  );
}
