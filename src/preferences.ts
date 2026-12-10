import { useEffect, useState } from 'preact/hooks';
import { detectLang, type Lang } from './i18n';
import { safeStorage, tryStore } from './storage';
import { applyTheme, readTheme, THEME_KEY, type Theme } from './theme';

const LANG_KEY = 'snowinfo:lang';

/** The interface language: saved choice, else the browser's; set on <html lang> and remembered. */
export function useLang(): [Lang, (lang: Lang) => void] {
  const [lang, setLang] = useState<Lang>(() =>
    detectLang(safeStorage()?.getItem(LANG_KEY) ?? null, navigator.languages ?? [navigator.language]),
  );
  useEffect(() => {
    document.documentElement.lang = lang;
    tryStore((s) => s.setItem(LANG_KEY, lang));
  }, [lang]);
  return [lang, setLang];
}

/** Light, dark or the system's: applied to the page and remembered (except "system", the default). */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() => readTheme(safeStorage()));
  useEffect(() => {
    applyTheme(theme);
    tryStore((s) => (theme === 'system' ? s.removeItem(THEME_KEY) : s.setItem(THEME_KEY, theme)));
  }, [theme]);
  return [theme, setTheme];
}
