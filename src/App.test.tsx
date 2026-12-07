import { render, screen, waitFor } from '@testing-library/preact';

const badgeText = () => document.querySelector('.card .badge')?.textContent;
import { App, WEATHER_TIMEOUT_MS } from './App';
import { sampleResort } from './test/fixtures';

vi.mock('./components/ResortMap', () => ({ ResortMap: () => <div data-testid="map" /> }));

function mockFetch(weatherOk = true) {
  return vi.fn(async (url: string) => {
    if (url.endsWith('resorts.json')) return new Response(JSON.stringify([sampleResort]));
    if (url.endsWith('status-overrides.json')) return new Response('[]');
    if (url.startsWith('https://api.open-meteo.com/')) {
      if (!weatherOk) return new Response('fail', { status: 503 });
      return new Response(JSON.stringify({
        current: { time: '2027-01-10T09:00', temperature_2m: -6 },
        hourly: { time: ['2027-01-10T09:00'], snow_depth: [1.2] },
        daily: { time: ['2027-01-09', '2027-01-10'], snowfall_sum: [12, 3] },
      }));
    }
    return new Response('not found', { status: 404 });
  });
}

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '#/resorts';
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-10T00:30:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('loads resorts and weather, then shows the computed status', async () => {
    vi.stubGlobal('fetch', mockFetch());
    render(<App />);
    await waitFor(() => expect(screen.getByText('Snow ~120 cm')).toBeTruthy());
    expect(badgeText()).toBe('OpenEstimated');
    expect(screen.getByText('1 resort')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('SnowInfo');
  });

  it('falls back to season dates when weather fails', async () => {
    vi.stubGlobal('fetch', mockFetch(false));
    render(<App />);
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/unavailable/));
    expect(badgeText()).toBe('OpenEstimated');
  });

  it('falls back to season dates when weather takes too long', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date('2027-01-10T00:30:00Z'));
    const fetchFn = mockFetch();
    vi.stubGlobal('fetch', vi.fn((url: string) => (url.startsWith('https://api.open-meteo.com/') ? new Promise(() => {}) : fetchFn(url))));
    render(<App />);
    await vi.advanceTimersByTimeAsync(WEATHER_TIMEOUT_MS);
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/unavailable/));
    expect(badgeText()).toBe('OpenEstimated');
  });

  it('opens the resort page from the URL', async () => {
    window.location.hash = '#/resort/furano';
    vi.stubGlobal('fetch', mockFetch());
    render(<App />);
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Furano Ski Area' })).toBeTruthy());
  });

  it('still works when saving the language throws (storage full or blocked)', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    vi.stubGlobal('fetch', mockFetch());
    render(<App />);
    await waitFor(() => expect(screen.getByText('Snow ~120 cm')).toBeTruthy());
  });

  it('restores filters from the URL', async () => {
    window.location.hash = '#/?status=no_snow';
    vi.stubGlobal('fetch', mockFetch());
    render(<App />);
    await waitFor(() => expect(screen.getByText('No resorts match these filters.')).toBeTruthy());
  });

  it('opens on the landing page, which links to the list', async () => {
    window.location.hash = '';
    vi.stubGlobal('fetch', mockFetch());
    render(<App />);
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Japan’s ski resorts, with live snow'));
    expect(screen.getByRole('link', { name: 'Home' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Resorts' }).getAttribute('href')).toBe('#/resorts');
  });

  it('moves old list links to the new list address, keeping their filters', async () => {
    window.location.hash = '#/?status=no_snow';
    vi.stubGlobal('fetch', mockFetch());
    render(<App />);
    await waitFor(() => expect(screen.getByText('No resorts match these filters.')).toBeTruthy());
    expect(window.location.hash).toBe('#/resorts?status=no_snow');
  });
});
