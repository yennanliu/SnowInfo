import { fireEvent, render, screen } from '@testing-library/preact';
import { FilterBar } from './FilterBar';
import { DEFAULT_FILTERS } from '../filters';

describe('FilterBar', () => {
  const setup = (filters = DEFAULT_FILTERS) => {
    const onChange = vi.fn();
    render(<FilterBar filters={filters} onChange={onChange} lang="en" prefectures={['Hokkaido', 'Nagano']} />);
    return onChange;
  };

  it('updates the search text', () => {
    const onChange = setup();
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'niseko' } });
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, q: 'niseko' });
  });

  it('toggles status chips', () => {
    const onChange = setup({ ...DEFAULT_FILTERS, statuses: ['open'] });
    expect(screen.getByRole('button', { name: 'Open' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_FILTERS, statuses: [] });
    fireEvent.click(screen.getByRole('button', { name: 'No snow yet' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_FILTERS, statuses: ['open', 'no_snow'] });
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

  it('resets all filters', () => {
    const onChange = setup({ ...DEFAULT_FILTERS, q: 'x', statuses: ['open'] });
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(onChange).toHaveBeenLastCalledWith(DEFAULT_FILTERS);
  });
});
