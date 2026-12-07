import { t, type Lang } from '../i18n';

const LABELS: Record<Lang, string> = { en: 'EN', 'zh-TW': '繁中' };

export function LangSwitch({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <div class="lang-switch" role="group" aria-label={t(lang, 'lang.label')}>
      {(Object.keys(LABELS) as Lang[]).map((l) => (
        <button key={l} type="button" aria-pressed={l === lang} onClick={() => onChange(l)}>
          {LABELS[l]}
        </button>
      ))}
    </div>
  );
}
