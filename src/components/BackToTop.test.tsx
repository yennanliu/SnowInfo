import { act, fireEvent, render, screen } from '@testing-library/preact';
import { BackToTop, backToTopShown } from './BackToTop';

const scrollTo = (y: number) =>
  act(() => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
    fireEvent.scroll(window);
  });

describe('backToTopShown', () => {
  const base = { lastY: 2000, atEnd: false, gutter: false, was: false };
  it('stays hidden near the top', () => {
    expect(backToTopShown({ ...base, y: 800, lastY: 1000, gutter: true })).toBe(false);
  });
  it('always shows far down when it sits in the margin', () => {
    expect(backToTopShown({ ...base, y: 3000, gutter: true })).toBe(true);
  });
  it('over the content, shows on the way up or at the end and hides on the way down', () => {
    expect(backToTopShown({ ...base, y: 2500 })).toBe(false);
    expect(backToTopShown({ ...base, y: 1800 })).toBe(true);
    expect(backToTopShown({ ...base, y: 2500, atEnd: true })).toBe(true);
    expect(backToTopShown({ ...base, y: 2002, was: true })).toBe(true);
  });
});

describe('BackToTop', () => {
  afterEach(() => {
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    vi.unstubAllGlobals();
  });

  it('appears when scrolling back up from far down and scrolls to the top', async () => {
    const go = vi.fn();
    vi.stubGlobal('scrollTo', go);
    Object.defineProperty(document.documentElement, 'scrollHeight', { value: 10_000, configurable: true });
    render(<BackToTop lang="en" />);
    expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull();
    await scrollTo(3000);
    expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull();
    await scrollTo(2600);
    fireEvent.click(screen.getByRole('button', { name: 'Back to top' }));
    expect(go).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    await scrollTo(2900);
    expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull();
  });
});
