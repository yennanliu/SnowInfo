import type { JSX } from 'preact';
import { t, type Lang } from '../i18n';
import { THEMES, type Theme } from '../theme';

const ICONS: Record<Theme, JSX.Element> = {
  system: <path d="M12 3a9 9 0 1 0 0 18V3z" fill="currentColor" />,
  light: (
    <g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
      <circle cx="12" cy="12" r="4" fill="currentColor" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </g>
  ),
  dark: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor" />,
};

export function ThemeSwitch({ theme, onChange, lang }: { theme: Theme; onChange: (t: Theme) => void; lang: Lang }) {
  return (
    <div class="pill-switch" role="group" aria-label={t(lang, 'theme.label')}>
      {THEMES.map((th) => {
        const label = t(lang, `theme.${th}`);
        return (
          <button key={th} type="button" aria-pressed={th === theme} aria-label={label} title={label} onClick={() => onChange(th)}>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">{ICONS[th]}</svg>
          </button>
        );
      })}
    </div>
  );
}
