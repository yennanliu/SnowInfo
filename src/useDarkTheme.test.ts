// @vitest-environment jsdom
import { isDarkTheme } from './useDarkTheme';

describe('isDarkTheme', () => {
  it('follows an explicit choice, else the system setting', () => {
    const root = document.createElement('html');
    expect(isDarkTheme(root, true)).toBe(true);
    expect(isDarkTheme(root, false)).toBe(false);
    root.dataset.theme = 'light';
    expect(isDarkTheme(root, true)).toBe(false);
    root.dataset.theme = 'dark';
    expect(isDarkTheme(root, false)).toBe(true);
  });
});
