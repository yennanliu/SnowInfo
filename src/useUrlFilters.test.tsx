import { act, renderHook } from '@testing-library/preact';
import type { Route } from './router';
import { useUrlFilters } from './useUrlFilters';

const list: Route = { name: 'list' };
const home: Route = { name: 'home' };

describe('useUrlFilters', () => {
  beforeEach(() => {
    window.location.hash = '';
  });

  it('starts from the filters in the URL', () => {
    window.location.hash = '#/resorts?status=open';
    const { result } = renderHook(() => useUrlFilters(list));
    expect(result.current.filters.statuses).toEqual(['open']);
    expect(result.current.listHref).toBe('#/resorts?status=open');
  });

  it('writes the filters back to the URL on the list page', async () => {
    window.location.hash = '#/resorts';
    const { result } = renderHook(() => useUrlFilters(list));
    await act(() => result.current.setFilters({ ...result.current.filters, q: 'teine' }));
    expect(window.location.hash).toBe('#/resorts?q=teine');
  });

  it('leaves the URL alone on other pages, but keeps the list link', () => {
    window.location.hash = '#/resorts?q=teine';
    const { result, rerender } = renderHook(({ route }) => useUrlFilters(route), { initialProps: { route: list as Route } });
    window.location.hash = '#/';
    rerender({ route: home });
    expect(window.location.hash).toBe('#/');
    expect(result.current.listHref).toBe('#/resorts?q=teine');
  });

  it('picks up filters from a link that opens the list', () => {
    window.location.hash = '#/';
    const { result, rerender } = renderHook(({ route }) => useUrlFilters(route), { initialProps: { route: home as Route } });
    window.location.hash = '#/resorts?status=no_snow';
    rerender({ route: { name: 'list' } });
    expect(result.current.filters.statuses).toEqual(['no_snow']);
    expect(window.location.hash).toBe('#/resorts?status=no_snow');
  });

  it('moves old list links to the new address', () => {
    window.location.hash = '#/?status=no_snow';
    renderHook(() => useUrlFilters(list));
    expect(window.location.hash).toBe('#/resorts?status=no_snow');
  });
});
