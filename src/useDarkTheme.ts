import { useEffect, useState } from 'preact/hooks';
import { useMediaQuery } from './useMediaQuery';

/** The page is dark when dark is chosen, or when following a dark system setting. */
export function isDarkTheme(root: HTMLElement, systemDark: boolean): boolean {
  const chosen = root.dataset.theme;
  return chosen === 'dark' || (chosen !== 'light' && systemDark);
}

/** Whether the page is in dark mode, kept up to date with the theme switch. */
export function useDarkTheme(): boolean {
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  const [dark, setDark] = useState(() => isDarkTheme(root, systemDark));
  useEffect(() => {
    const update = () => setDark(isDarkTheme(root, systemDark));
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, [root, systemDark]);
  return dark;
}
