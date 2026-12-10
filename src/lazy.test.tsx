import { render, screen, waitFor } from '@testing-library/preact';
import { lazyPage } from './lazy';
import type { Lang } from './i18n';

type HelloProps = { lang: Lang; name: string };
function Hello({ name }: HelloProps) {
  return <h1>Hello {name}</h1>;
}

describe('lazyPage', () => {
  it('shows a loading line, then the page once its code arrives', async () => {
    const Page = lazyPage(async () => Hello);
    render(<Page lang="en" name="Teine" />);
    expect(screen.getByRole('status').textContent).toBe('Loading…');
    await waitFor(() => expect(screen.getByRole('heading').textContent).toBe('Hello Teine'));
  });

  it('loads the code once, however often it is preloaded or shown', async () => {
    const load = vi.fn(async () => Hello);
    const Page = lazyPage(load);
    await Page.preload();
    await Page.preload();
    render(<Page lang="en" name="a" />);
    // Already loaded: no loading line, not even for a moment.
    expect(screen.getByRole('heading').textContent).toBe('Hello a');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('offers a reload when the code cannot be loaded (for example, after a new deploy), and tries again next time', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('chunk gone')).mockResolvedValue(Hello);
    const Page = lazyPage<HelloProps>(load);
    const first = render(<Page lang="zh-TW" name="a" />);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch('無法載入這一頁'));
    expect(screen.getByRole('link', { name: '重新載入' })).toBeTruthy();
    first.unmount();
    render(<Page lang="en" name="b" />);
    await waitFor(() => expect(screen.getByRole('heading').textContent).toBe('Hello b'));
    expect(load).toHaveBeenCalledTimes(2);
  });
});
