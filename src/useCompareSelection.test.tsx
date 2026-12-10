import { act, renderHook } from '@testing-library/preact';
import { COMPARE_KEY } from './data/compare';
import type { Route } from './router';
import { useCompareSelection } from './useCompareSelection';

const home: Route = { name: 'home' };
const compareRoute = (ids: string[]): Route => ({ name: 'compare', ids });

describe('useCompareSelection', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '';
  });

  it('starts from the saved selection and saves changes', async () => {
    localStorage.setItem(COMPARE_KEY, JSON.stringify(['a']));
    const { result } = renderHook(() => useCompareSelection(home, null));
    expect(result.current.ids).toEqual(['a']);
    await act(() => result.current.toggle('b'));
    expect(result.current.ids).toEqual(['a', 'b']);
    expect(JSON.parse(localStorage.getItem(COMPARE_KEY)!)).toEqual(['a', 'b']);
  });

  it('takes the selection from a shared link, and the link follows the selection on the compare page', async () => {
    window.location.hash = '#/compare?ids=a,b';
    const { result } = renderHook(() => useCompareSelection(compareRoute(['a', 'b']), null));
    expect(result.current.ids).toEqual(['a', 'b']);
    await act(() => result.current.toggle('a'));
    expect(window.location.hash).toBe('#/compare?ids=b');
  });

  it('leaves the URL alone on other pages', async () => {
    window.location.hash = '#/';
    const { result } = renderHook(() => useCompareSelection(home, null));
    await act(() => result.current.toggle('a'));
    expect(window.location.hash).toBe('#/');
  });

  it('drops resorts that are not in the data, once the data is in', () => {
    window.location.hash = '#/compare?ids=a,gone';
    const route = compareRoute(['a', 'gone']);
    const { result, rerender } = renderHook(({ known }) => useCompareSelection(route, known), {
      initialProps: { known: null as ReadonlySet<string> | null },
    });
    expect(result.current.ids).toEqual(['a', 'gone']);
    rerender({ known: new Set(['a', 'b']) });
    expect(result.current.ids).toEqual(['a']);
  });
});
