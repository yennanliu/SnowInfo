import { fireEvent, render, screen } from '@testing-library/preact';
import { Fold, readOpen, saveOpen } from './Fold';

function memoryStore(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  };
}

describe('Fold', () => {
  beforeEach(() => window.localStorage.clear());

  it('starts closed with its heading and summary showing', () => {
    const { container } = render(<Fold id="bus" title="Buses" summary="2 routes" lang="en"><p>Table</p></Fold>);
    const details = container.querySelector('details')!;
    expect(details.open).toBe(false);
    expect(screen.getByRole('heading', { level: 2, name: 'Buses' })).toBeTruthy();
    expect(screen.getByText('2 routes')).toBeTruthy();
    expect(screen.getByText('Show')).toBeTruthy();
  });

  it('remembers being opened, per section', () => {
    const { container, unmount } = render(<Fold id="bus" title="Buses" lang="en"><p>Table</p></Fold>);
    const details = container.querySelector('details')!;
    details.open = true;
    fireEvent(details, new Event('toggle'));
    expect(screen.getByText('Hide')).toBeTruthy();
    unmount();
    expect(readOpen('bus')).toBe(true);
    expect(readOpen('courses')).toBe(false);
    const again = render(<Fold id="bus" title="Buses" lang="zh-TW"><p>Table</p></Fold>);
    expect(again.container.querySelector('details')!.open).toBe(true);
    expect(screen.getByText('收合')).toBeTruthy();
  });

  it('forgets when closed again, and survives a broken store', () => {
    const store = memoryStore();
    saveOpen('courses', true, store);
    expect(readOpen('courses', store)).toBe(true);
    saveOpen('courses', false, store);
    expect(store.length).toBe(0);
    const broken = { ...store, getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('full'); } } as Storage;
    expect(readOpen('courses', broken)).toBe(false);
    expect(() => saveOpen('courses', true, broken)).not.toThrow();
    expect(readOpen('courses', null)).toBe(false);
  });
});
