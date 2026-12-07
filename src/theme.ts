export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];
/** Also read by the inline script in index.html, which applies the theme before first paint. */
export const THEME_KEY = 'snowinfo:theme';

export function readTheme(storage: Pick<Storage, 'getItem'> | null): Theme {
  const saved = storage?.getItem(THEME_KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
}

/** An explicit choice sets data-theme on <html>; "system" leaves it to prefers-color-scheme. */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement) {
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
}
