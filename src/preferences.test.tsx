import { act, renderHook } from '@testing-library/preact';
import { useLang, useTheme } from './preferences';

describe('useLang', () => {
  beforeEach(() => localStorage.clear());

  it('uses the saved language, sets it on <html> and saves a change', async () => {
    localStorage.setItem('snowinfo:lang', 'zh-TW');
    const { result } = renderHook(() => useLang());
    expect(result.current[0]).toBe('zh-TW');
    expect(document.documentElement.lang).toBe('zh-TW');
    await act(() => result.current[1]('en'));
    expect(localStorage.getItem('snowinfo:lang')).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('still works when storage throws', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const { result } = renderHook(() => useLang());
    await act(() => result.current[1]('zh-TW'));
    expect(result.current[0]).toBe('zh-TW');
    vi.restoreAllMocks();
  });
});

describe('useTheme', () => {
  beforeEach(() => localStorage.clear());

  it('applies the theme and remembers an explicit choice, but not "system"', async () => {
    const { result } = renderHook(() => useTheme());
    await act(() => result.current[1]('dark'));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('snowinfo:theme')).toBe('dark');
    await act(() => result.current[1]('system'));
    expect(localStorage.getItem('snowinfo:theme')).toBeNull();
  });
});
