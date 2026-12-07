import { fireEvent, render, screen } from '@testing-library/preact';
import { ShareButton, shareUrlHere } from './ShareButton';

describe('shareUrlHere', () => {
  it('points at the resort share page beside the current page', () => {
    expect(shareUrlHere('furano', 'https://yennj12.js.org/SnowInfo/#/resort/furano')).toBe('https://yennj12.js.org/SnowInfo/resort/furano/');
    expect(shareUrlHere('furano', 'http://localhost:4173/#/resort/furano?x=1')).toBe('http://localhost:4173/resort/furano/');
  });
});

describe('ShareButton', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses the share sheet when there is one', async () => {
    const shareFn = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { ...navigator, share: shareFn });
    render(<ShareButton id="furano" title="Furano" lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(shareFn).toHaveBeenCalledWith({ title: 'Furano', url: expect.stringMatching(/\/resort\/furano\/$/) });
  });

  it('otherwise copies the link and says so', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { ...navigator, share: undefined, clipboard: { writeText } });
    render(<ShareButton id="furano" title="Furano" lang="zh-TW" />);
    fireEvent.click(screen.getByRole('button', { name: '分享' }));
    expect(await screen.findByText('已複製連結')).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/resort\/furano\/$/));
  });
});
