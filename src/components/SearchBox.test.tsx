import { fireEvent, render, screen } from '@testing-library/preact';
import type { ResortView } from '../filters';
import { makeResort } from '../test/fixtures';
import { cycle, SearchBox } from './SearchBox';

const view = (id: string, en: string): ResortView => ({
  resort: makeResort({ id, name: { ja: id, en } }),
  status: { status: 'open', source: 'estimated' },
  conditions: null,
});
const views = [view('niseko-village', 'Niseko Village'), view('annupuri', 'Niseko Annupuri'), view('furano', 'Furano')];

function setup(examples: string[] = []) {
  const onSearch = vi.fn();
  render(<SearchBox views={views} onSearch={onSearch} lang="en" examples={examples} />);
  const box = screen.getByRole('combobox', { name: 'Find a resort' });
  return { onSearch, box };
}

describe('cycle', () => {
  it('moves through the typed text (-1) and the suggestions, wrapping around', () => {
    expect(cycle(-1, 1, 3)).toBe(0);
    expect(cycle(2, 1, 3)).toBe(-1);
    expect(cycle(-1, -1, 3)).toBe(2);
    expect(cycle(0, -1, 3)).toBe(-1);
  });
});

describe('SearchBox', () => {
  beforeEach(() => { window.location.hash = '#/'; });

  it('suggests matching resorts while typing', () => {
    const { box } = setup();
    fireEvent.input(box, { target: { value: 'nis' } });
    expect(box.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('option').map((o) => o.querySelector('.search__name')?.textContent)).toEqual(['Niseko Village', 'Niseko Annupuri']);
  });

  it('searches the list with the typed text on Enter', () => {
    const { box, onSearch } = setup();
    fireEvent.input(box, { target: { value: '  nis ' } });
    fireEvent.submit(screen.getByRole('search'));
    expect(onSearch).toHaveBeenCalledWith('nis');
  });

  it('opens the suggestion picked with the arrow keys', () => {
    const { box, onSearch } = setup();
    fireEvent.input(box, { target: { value: 'nis' } });
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    const second = screen.getAllByRole('option')[1]!;
    expect(second.getAttribute('aria-selected')).toBe('true');
    expect(box.getAttribute('aria-activedescendant')).toBe(second.id);
    fireEvent.submit(screen.getByRole('search'));
    expect(window.location.hash).toBe('#/resort/annupuri');
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('opens a suggestion when it is clicked', () => {
    const { box } = setup();
    fireEvent.input(box, { target: { value: 'fur' } });
    const first = screen.getAllByRole('option')[0]!;
    expect(first.querySelector('.search__name')?.textContent).toBe('Furano');
    fireEvent.mouseDown(first);
    expect(window.location.hash).toBe('#/resort/furano');
  });

  it('closes the list with Escape, then clears the text', () => {
    const { box } = setup();
    fireEvent.input(box, { target: { value: 'nis' } });
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.keyDown(box, { key: 'Escape' });
    expect((box as HTMLInputElement).value).toBe('');
  });

  it('clears the text with the clear button and shows the / hint when empty', () => {
    const { box } = setup();
    expect(screen.getByTitle('Press / to search')).toBeTruthy();
    fireEvent.input(box, { target: { value: 'fur' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect((box as HTMLInputElement).value).toBe('');
  });

  it('focuses the box when / is pressed elsewhere on the page', () => {
    const { box } = setup();
    fireEvent.keyDown(document, { key: '/' });
    expect(document.activeElement).toBe(box);
  });

  it('searches an example when it is clicked', () => {
    const { onSearch } = setup(['Hakuba']);
    fireEvent.click(screen.getByRole('button', { name: 'Hakuba' }));
    expect(onSearch).toHaveBeenCalledWith('Hakuba');
  });
});
