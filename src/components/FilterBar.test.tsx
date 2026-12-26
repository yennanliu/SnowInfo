import { fireEvent, render, screen } from '@testing-library/preact';
import { FilterBar } from './FilterBar';
import { DEFAULT_FILTERS, type Filters } from '../filters';
import type { SnowStatus } from '../types';

const COUNTS: Record<SnowStatus, number> = { open: 12, ready_to_open: 3, base_building: 0, no_snow: 5, season_ended: 0, off_season: 1 };

describe('FilterBar', () => {
  const setup = (filters: Filters = DEFAULT_FILTERS) => {
    const onChange = vi.fn();
    render(
      <FilterBar
        filters={filters}
        onChange={onChange}
        lang="en"
        prefectures={['Hokkaido', 'Nagano']}
        towns={[
          { value: 'Asahikawa City', label: 'Asahikawa City', count: 3 },
          { value: 'Sapporo City', label: 'Sapporo City', count: 6 },
        ]}
        counts={COUNTS}
        suggestions={['Niseko Grand Hirafu', 'Kamui Ski Links']}
      />,
    );
    return onChange;
  };

  it('updates the search text', () => {
    const onChange = setup();
    fireEvent.input(screen.getByRole('combobox', { name: 'Search by name or town' }), { target: { value: 'niseko' } });
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, q: 'niseko' });
  });

  it('has no clear button without search text', () => {
    setup();
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
  });

  it('clears the search with one tap', () => {
    const onChange = setup({ ...DEFAULT_FILTERS, q: 'niseko' });
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onChange).toHaveBeenLastCalledWith(DEFAULT_FILTERS);
  });

  it('suggests resort names as you type', () => {
    setup();
    const list = document.getElementById(screen.getByRole('combobox', { name: 'Search by name or town' }).getAttribute('list')!);
    expect([...(list?.querySelectorAll('option') ?? [])].map((o) => o.value)).toEqual(['Niseko Grand Hirafu', 'Kamui Ski Links']);
  });

  it('toggles status chips that show how many resorts each would give', () => {
    const onChange = setup({ ...DEFAULT_FILTERS, statuses: ['open'] });
    const open = screen.getByRole('button', { name: /^Open ?\(12\)$/ });
    expect(open.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(open);
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_FILTERS, statuses: [] });
    fireEvent.click(screen.getByRole('button', { name: /^No snow yet ?\(5\)$/ }));
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_FILTERS, statuses: ['open', 'no_snow'] });
  });

  it('dims chips that would give no resorts', () => {
    setup();
    const empty = screen.getAllByRole('button').filter((b) => b.classList.contains('chip--empty'));
    expect(empty).toHaveLength(2);
  });

  it('toggles the fresh snow filter', () => {
    const onChange = setup();
    const fresh = screen.getByRole('button', { name: /Fresh snow/ });
    expect(fresh.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(fresh);
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_FILTERS, fresh: true });
  });

  it('picks a region, prefecture and sort', () => {
    const onChange = setup();
    fireEvent.change(screen.getByLabelText('Region'), { target: { value: 'hokkaido' } });
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_FILTERS, regions: ['hokkaido'] });
    fireEvent.change(screen.getByLabelText('Prefecture'), { target: { value: 'Nagano' } });
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_FILTERS, prefectures: ['Nagano'] });
    fireEvent.change(screen.getByLabelText('Sort'), { target: { value: 'snow' } });
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_FILTERS, sort: 'snow' });
  });

  it('picks a city or town, showing resort counts', () => {
    const onChange = setup();
    expect(screen.getByRole('option', { name: 'Asahikawa City (3)' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('City / town'), { target: { value: 'Asahikawa City' } });
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_FILTERS, towns: ['Asahikawa City'] });
  });

  it('clears the town when the prefecture changes', () => {
    const onChange = setup({ ...DEFAULT_FILTERS, towns: ['Asahikawa City'] });
    fireEvent.change(screen.getByLabelText('Prefecture'), { target: { value: 'Nagano' } });
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_FILTERS, prefectures: ['Nagano'] });
  });

  it('folds the dropdowns behind a Filters button that counts active ones', () => {
    setup({ ...DEFAULT_FILTERS, regions: ['hokkaido'], towns: ['Sapporo City'] });
    const toggle = screen.getByRole('button', { name: 'Filters (2)' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(toggle.getAttribute('aria-controls')!)?.classList.contains('filters__more--open')).toBe(true);
  });

  it('lists active filters as removable tokens', () => {
    const onChange = setup({ ...DEFAULT_FILTERS, regions: ['hokkaido'], fresh: true });
    const group = screen.getByRole('group', { name: 'Active filters' });
    expect(group.textContent).toContain('Hokkaido');
    fireEvent.click(screen.getByRole('button', { name: 'Remove filter: Fresh snow' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_FILTERS, regions: ['hokkaido'] });
  });

  it('clears everything at once', () => {
    const onChange = setup({ ...DEFAULT_FILTERS, q: 'x', statuses: ['open'], sort: 'snow' });
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    // Keeps the chosen sort: it orders results rather than filtering them.
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_FILTERS, sort: 'snow' });
  });

  it('shows no token row without active filters', () => {
    setup();
    expect(screen.queryByRole('group', { name: 'Active filters' })).toBeNull();
  });

  it('toggles the route planner filter', () => {
    const onChange = setup();
    const chip = screen.getByRole('button', { name: /^Route planner/ });
    expect(chip.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(chip);
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, routes: true });
  });
});
