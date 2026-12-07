import { useCompare } from '../compareContext';
import { compareHref, MAX_COMPARE } from '../data/compare';
import { t, type Lang } from '../i18n';

/** Adds a resort to the comparison, or takes it out; says when the comparison is full. */
export function CompareButton({ id, name, lang }: { id: string; name: string; lang: Lang }) {
  const { ids, toggle } = useCompare();
  const picked = ids.includes(id);
  const full = !picked && ids.length >= MAX_COMPARE;
  return (
    <button
      type="button"
      class={`compare-button${picked ? ' compare-button--on' : ''}`}
      aria-pressed={picked}
      aria-label={`${t(lang, 'compare.add')}: ${name}`}
      disabled={full}
      title={full ? t(lang, 'compare.full', { n: MAX_COMPARE }) : undefined}
      onClick={() => toggle(id)}
    >
      <span aria-hidden="true">{picked ? '✓ ' : '+ '}</span>
      {t(lang, 'compare.add')}
    </button>
  );
}

/** A bar at the foot of the page while resorts are picked: go to the comparison, or clear it. */
export function CompareTray({ lang }: { lang: Lang }) {
  const { ids, set } = useCompare();
  if (!ids.length) return null;
  return (
    <aside class="compare-tray" aria-label={t(lang, 'compare.title')}>
      <a class="button button--primary" href={compareHref(ids)}>
        {t(lang, 'compare.go', { n: ids.length })}
      </a>
      <button type="button" class="link-button" onClick={() => set([])}>{t(lang, 'compare.clear')}</button>
    </aside>
  );
}
