import { fireEvent, render, screen } from '@testing-library/preact';
import { CompareContext, type CompareSelection } from '../compareContext';
import { MAX_COMPARE } from '../data/compare';
import { CompareButton, CompareTray } from './CompareButton';

function withSelection(ids: string[], ui: preact.ComponentChild) {
  const selection: CompareSelection = { ids, toggle: vi.fn(), set: vi.fn() };
  render(<CompareContext.Provider value={selection}>{ui}</CompareContext.Provider>);
  return selection;
}

describe('CompareButton', () => {
  it('adds a resort that is not picked', () => {
    const s = withSelection([], <CompareButton id="teine" name="Teine" lang="en" />);
    const button = screen.getByRole('button', { name: 'Compare: Teine' });
    expect(button.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(button);
    expect(s.toggle).toHaveBeenCalledWith('teine');
  });

  it('shows a picked resort as pressed', () => {
    withSelection(['teine'], <CompareButton id="teine" name="Teine" lang="en" />);
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
  });

  it('is disabled, and says why, when the comparison is full', () => {
    const full = Array.from({ length: MAX_COMPARE }, (_, i) => `r${i}`);
    withSelection(full, <CompareButton id="teine" name="Teine" lang="en" />);
    const button = screen.getByRole('button') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.title).toBe(`You can compare up to ${MAX_COMPARE} resorts. Remove one first.`);
  });

  it('stays enabled for a picked resort when full, so it can be taken out', () => {
    const full = Array.from({ length: MAX_COMPARE }, (_, i) => `r${i}`);
    withSelection(full, <CompareButton id="r0" name="R0" lang="en" />);
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('CompareTray', () => {
  it('is hidden while nothing is picked', () => {
    withSelection([], <CompareTray lang="en" />);
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('links to the comparison and clears it', () => {
    const s = withSelection(['a', 'b'], <CompareTray lang="en" />);
    expect(screen.getByRole('link', { name: 'Compare 2 resorts →' }).getAttribute('href')).toBe('#/compare?ids=a,b');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(s.set).toHaveBeenCalledWith([]);
  });
});
