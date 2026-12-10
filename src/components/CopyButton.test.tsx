import { fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { CopyBlock, CopyButton } from './CopyButton';

describe('CopyButton', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('copies the text and says so for two seconds', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    render(<CopyButton text="npm test" lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => expect(screen.getByRole('button').textContent).toBe('Copied'));
    expect(writeText).toHaveBeenCalledWith('npm test');
    await vi.advanceTimersByTimeAsync(2000);
    expect(screen.getByRole('button').textContent).toBe('Copy');
  });

  it('falls back to a prompt with the text where the clipboard is blocked', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: async () => { throw new Error('denied'); } } });
    const prompt = vi.spyOn(window, 'prompt').mockReturnValue(null);
    render(<CopyButton text="npm test" lang="en" />);
    fireEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(prompt).toHaveBeenCalledWith(expect.any(String), 'npm test'));
  });

  it('uses a custom label', () => {
    render(<CopyButton text="x" lang="en" label="Copy prompt" />);
    expect(screen.getByRole('button', { name: 'Copy prompt' })).toBeTruthy();
  });
});

describe('CopyBlock', () => {
  it('shows the text with a copy button', () => {
    render(<CopyBlock text="npm run dev" lang="en" />);
    expect(screen.getByText('npm run dev').tagName).toBe('CODE');
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy();
  });
});
