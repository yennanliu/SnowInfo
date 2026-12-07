import { act, fireEvent, render, screen } from '@testing-library/preact';
import { BackToTop } from './BackToTop';

describe('BackToTop', () => {
  it('appears after scrolling down and scrolls back to the top', () => {
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    render(<BackToTop lang="en" />);
    expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull();
    act(() => {
      Object.defineProperty(window, 'scrollY', { value: 2000, configurable: true });
      fireEvent.scroll(window);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Back to top' }));
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    vi.unstubAllGlobals();
  });
});
