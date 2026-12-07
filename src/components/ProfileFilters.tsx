import { FEATURES, type Feature } from '../data/profile';
import { SKILL_STAGES, type SkillStage } from '../data/skill';
import type { Filters, ProfileCounts } from '../filters';
import { t, type Lang } from '../i18n';

const FEATURE_ICON: Record<Feature, string> = {
  night: '🌙', powder: '❄', moguls: '〰', forest: '🌲', park: '⛷', longRun: '↔', family: '👪', gondola: '🚡', bus: '🚌',
};

interface Props {
  filters: Filters;
  onChange: (f: Filters) => void;
  counts: ProfileCounts;
  lang: Lang;
}

const toggle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

/**
 * "Good for" levels and features, folded away until opened (open from the
 * start when one is chosen). Each chip shows how many resorts it would leave.
 */
export function ProfileFilters({ filters, onChange, counts, lang }: Props) {
  const chosen = filters.levels.length + filters.features.length;
  const chip = (pressed: boolean, n: number, label: string, onClick: () => void, icon?: string) => (
    <button
      type="button"
      class={`chip chip--profile${n === 0 && !pressed ? ' chip--empty' : ''}`}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      {label}
      <span class="chip__count" aria-hidden="true">{n}</span>
      <span class="visually-hidden">{` (${n})`}</span>
    </button>
  );
  return (
    <details class="profile-filters" open={chosen > 0}>
      <summary class="profile-filters__summary">
        <span aria-hidden="true">🎿</span>
        {chosen ? t(lang, 'filters.levelsFeaturesCount', { n: chosen }) : t(lang, 'filters.levelsFeatures')}
      </summary>
      <div class="profile-filters__body">
        <div class="profile-filters__group" role="group" aria-label={t(lang, 'filters.level')}>
          <span class="profile-filters__label">{t(lang, 'filters.level')}</span>
          <div class="profile-filters__chips">
            {SKILL_STAGES.map((s: SkillStage) =>
              chip(filters.levels.includes(s), counts.levels[s], t(lang, `skill.${s}`), () =>
                onChange({ ...filters, levels: toggle(filters.levels, s) }),
              ),
            )}
          </div>
          <p class="profile-filters__hint">{t(lang, 'filters.levelHint')}</p>
        </div>
        <div class="profile-filters__group" role="group" aria-label={t(lang, 'filters.features')}>
          <span class="profile-filters__label">{t(lang, 'filters.features')}</span>
          <div class="profile-filters__chips">
            {FEATURES.map((f) =>
              chip(filters.features.includes(f), counts.features[f], t(lang, `feature.${f}`), () =>
                onChange({ ...filters, features: toggle(filters.features, f) }),
              FEATURE_ICON[f]),
            )}
          </div>
          <p class="profile-filters__hint">{t(lang, 'filters.featureHint')}</p>
        </div>
        {chosen > 0 && counts.unprofiled > 0 && (
          <p class="profile-filters__hint">{t(lang, 'filters.unprofiled', { n: counts.unprofiled })}</p>
        )}
      </div>
    </details>
  );
}
