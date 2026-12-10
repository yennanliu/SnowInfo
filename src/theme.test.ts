// @vitest-environment jsdom
import { applyTheme, readTheme, THEME_KEY } from './theme';

describe('theme', () => {
  it('reads a saved theme, defaulting to the system setting', () => {
    const store = (v: string | null) => ({ getItem: (k: string) => (k === THEME_KEY ? v : null) });
    expect(readTheme(store('dark'))).toBe('dark');
    expect(readTheme(store('light'))).toBe('light');
    expect(readTheme(store('purple'))).toBe('system');
    expect(readTheme(store(null))).toBe('system');
    expect(readTheme(null)).toBe('system');
  });

  it('sets data-theme for an explicit choice and clears it for system', () => {
    const root = document.createElement('html');
    applyTheme('dark', root);
    expect(root.dataset.theme).toBe('dark');
    applyTheme('system', root);
    expect(root.dataset.theme).toBeUndefined();
  });
});
