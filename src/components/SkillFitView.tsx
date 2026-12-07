import { SKILL_STAGES, type SkillFit, type SkillStage } from '../data/skill';
import { t, type Lang } from '../i18n';

/** "Linked S-turns to steeps and moguls", "everyone", or a list. */
export function bestForText(best: SkillStage[], lang: Lang): string {
  const name = (s: SkillStage) => t(lang, `skill.${s}`);
  if (best.length === SKILL_STAGES.length) return t(lang, 'skill.all');
  const idx = best.map((s) => SKILL_STAGES.indexOf(s));
  const contiguous = idx.every((v, i) => i === 0 || v === idx[i - 1]! + 1);
  if (contiguous && best.length >= 3) return t(lang, 'skill.range', { from: name(best[0]!), to: name(best.at(-1)!) });
  return best.map(name).join(lang === 'en' ? ', ' : '、');
}

/**
 * Who the resort suits: a headline that is always shown, and one row per skill
 * stage with a 3-step meter, folded away until opened.
 */
export function SkillFitView({ fit, lang }: { fit: SkillFit; lang: Lang }) {
  const c = fit.counts;
  return (
    <details class="skill">
      <summary class="skill__summary">
        <span class="skill__title">{t(lang, 'skill.title')}</span>
        <span class="skill__best">{t(lang, 'skill.best', { who: bestForText(fit.best, lang) })}</span>
        <span class="skill__more" aria-hidden="true">
          <span class="skill__open">{t(lang, 'skill.showDetail')}</span>
          <span class="skill__close">{t(lang, 'skill.hideDetail')}</span>
        </span>
      </summary>
      <ul class="skill__list">
        {SKILL_STAGES.map((s) => {
          const f = fit.fit[s];
          return (
            <li key={s} class={`skill__row skill__row--${f}`}>
              <span class="skill__name">
                {t(lang, `skill.${s}`)}
                <span class="skill__desc">{t(lang, `skill.${s}Desc`)}</span>
              </span>
              <span class="skill__meter" role="img" aria-label={t(lang, `skill.fit${f}`)}>
                {[1, 2, 3].map((n) => <span key={n} class={`skill__pip${n <= f ? ' skill__pip--on' : ''}`} />)}
              </span>
              <span class="skill__fit" aria-hidden="true">{t(lang, `skill.fit${f}`)}</span>
            </li>
          );
        })}
      </ul>
      <p class="muted">{t(lang, 'skill.note', { b: c.beginner, i: c.intermediate, a: c.advanced, e: c.expert })}</p>
    </details>
  );
}
