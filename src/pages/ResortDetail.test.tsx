import { fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { ResortDetail } from './ResortDetail';
import { SITE_TITLE } from '../site';
import { makeResort } from '../test/fixtures';
import type { ResortView } from '../filters';

vi.mock('../components/ResortMap', () => ({
  ResortMap: ({ highlight }: { highlight?: number[] }) => <div data-testid="map" data-highlight={(highlight ?? []).join(',')} />,
}));
// loadPistes runs for real unless a test swaps in its own runs.
const pistes = vi.hoisted(() => ({ loadPistes: vi.fn(), real: { fn: null as null | ((...a: unknown[]) => unknown) } }));
vi.mock('../data/pistes', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../data/pistes')>();
  pistes.real.fn = mod.loadPistes as never;
  pistes.loadPistes.mockImplementation((...a: unknown[]) => pistes.real.fn!(...a));
  return { ...mod, loadPistes: pistes.loadPistes };
});

const resort = makeResort({
  name: { ja: '富良野スキー場', en: 'Furano Ski Area', zhTW: '富良野滑雪場' },
  season: { plannedOpen: '2026-12-15', plannedClose: '2027-03-31', approximate: true },
  seasonNote: 'Mid-December 2026 until late March 2027',
  links: { snowjapan: 'https://www.snowjapan.com/x', official: 'https://www.furano.jp/' },
});
const view: ResortView = {
  resort,
  status: { status: 'base_building', source: 'estimated' },
  conditions: {
    snowDepthCm: 22, snowfall7dCm: 31.5, forecast3dCm: 16.6, tempC: -7.4, fetchedAt: '2026-12-07T00:30:00Z',
    daily: [
      { date: '2026-12-06', cm: 0, kind: 'past' },
      { date: '2026-12-07', cm: 9, kind: 'today' },
      { date: '2026-12-08', cm: 4.1, kind: 'forecast' },
    ],
  },
};

const ready = { status: 'ready' as const, fetchedAt: '2026-12-07T00:30:00Z' };

// Keep the page's own requests (details, pistes, the live outlook) off the network.
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ResortDetail', () => {
  it('shows the hero with all names, the status and a back link', () => {
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/?q=fu" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Furano Ski Area' })).toBeTruthy();
    expect(screen.getByText('富良野スキー場')).toBeTruthy();
    expect(screen.getByText('富良野滑雪場')).toBeTruthy();
    expect(screen.getByText('Snowing / base building')).toBeTruthy();
    expect(screen.getByRole('link', { name: /all resorts/i }).getAttribute('href')).toBe('#/?q=fu');
  });

  it('shows weather warnings and closures with their source', () => {
    const alerts = [
      { kind: 'blizzard' as const, level: 'special' as const, source: 'jma' as const, since: '2026-12-10T16:00:00+09:00', sourceUrl: 'https://www.jma.go.jp/bosai/warning/#area_code=0139500' },
      { kind: 'closed' as const, level: 'warning' as const, source: 'official' as const, since: '2026-12-10', sourceUrl: 'https://www.furano.jp/news', note: { en: 'All lifts stopped for the blizzard', zhTW: '暴風雪，所有纜車停駛' } },
    ];
    render(<ResortDetail weather={ready} view={{ ...view, alerts }} lang="en" today="2026-12-10" backHref="#/" />);
    const panel = screen.getByRole('alert', { name: 'Weather warnings and closures' });
    expect(panel.textContent).toMatch(/Blizzard emergency warning/);
    expect(panel.textContent).toMatch(/Closed/);
    expect(panel.textContent).toMatch(/All lifts stopped for the blizzard/);
    expect(panel.textContent).toMatch(/Issued Dec 10, 16:00 JST/);
    expect(screen.getByRole('link', { name: /Japan Meteorological Agency/ }).getAttribute('href')).toBe(alerts[0]!.sourceUrl);
    expect(screen.getByRole('link', { name: /Official notice/ }).getAttribute('href')).toBe(alerts[1]!.sourceUrl);
  });

  it('shows no alert panel without alerts', () => {
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('names the resort in the tab title, and restores it on leaving', async () => {
    const { unmount } = render(<ResortDetail weather={ready} view={view} lang="zh-TW" today="2026-12-07" backHref="#/" />);
    expect(document.title).toBe('富良野滑雪場 — SnowInfo');
    unmount();
    await waitFor(() => expect(document.title).toBe(SITE_TITLE));
  });

  it('puts the official website up front, opening in a new tab', () => {
    render(<ResortDetail weather={ready} view={view} lang="zh-TW" today="2026-12-07" backHref="#/" />);
    const link = screen.getByRole('link', { name: /前往官方網站/ });
    expect(link.getAttribute('href')).toBe('https://www.furano.jp/');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener');
  });

  it('has no official button when the site is unknown', () => {
    const noSite = { ...view, resort: { ...resort, links: { snowjapan: 'https://www.snowjapan.com/x' } } };
    render(<ResortDetail weather={ready} view={noSite} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.queryByRole('link', { name: /official/i })).toBeNull();
  });

  it('shows season dates with a countdown and the source text', () => {
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByText('~Dec 15 – ~Mar 31')).toBeTruthy();
    expect(screen.getByText('Opens in 8 days')).toBeTruthy();
    expect(screen.getByText('Mid-December 2026 until late March 2027')).toBeTruthy();
  });

  it('says tomorrow rather than "in 1 days"', () => {
    const { unmount } = render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-14" backHref="#/" />);
    expect(screen.getByText('Opens tomorrow')).toBeTruthy();
    unmount();
    render(<ResortDetail weather={ready} view={view} lang="zh-TW" today="2027-03-30" backHref="#/" />);
    expect(screen.getByText('明天關閉')).toBeTruthy();
  });

  it('counts down to closing in season', () => {
    render(<ResortDetail weather={ready} view={view} lang="zh-TW" today="2027-03-21" backHref="#/" />);
    expect(screen.getByText('距離關閉還有 10 天')).toBeTruthy();
  });

  it('shows snow now, labelled estimated', () => {
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByText('22 cm')).toBeTruthy();
    expect(screen.getByText('31.5 cm')).toBeTruthy();
    expect(screen.getByText('-7.4 °C')).toBeTruthy();
  });

  it('hides snow now when weather is unavailable', () => {
    render(<ResortDetail view={{ ...view, conditions: null }} weather={{ status: 'error' }} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.queryByRole('heading', { name: 'Snow now' })).toBeNull();
  });

  it('compares snow depth with the depth needed to open', () => {
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    const meter = screen.getByRole('meter', { name: 'Depth vs. needed to open' });
    expect(meter.getAttribute('aria-valuenow')).toBe('22');
    expect(meter.getAttribute('aria-valuemax')).toBe('30');
    expect(screen.getByText('22 of ~30 cm needed to open · 8 cm to go')).toBeTruthy();
  });

  it('says when the depth is enough to open', () => {
    const deep = { ...view, conditions: { ...view.conditions!, snowDepthCm: 85 } };
    render(<ResortDetail weather={ready} view={deep} lang="zh-TW" today="2026-12-07" backHref="#/" />);
    expect(screen.getByText('85 cm，已達開場所需的約 30 cm')).toBeTruthy();
  });

  it('charts daily snowfall, with the forecast marked', () => {
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByRole('heading', { name: 'Daily snowfall' })).toBeTruthy();
    const bars = screen.getAllByRole('listitem').filter((li) => li.classList.contains('snowchart__day'));
    expect(bars.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Dec 6: 0 cm', 'Today: 9 cm', 'Dec 8: 4.1 cm (forecast)',
    ]);
    expect(screen.getByText('Next 3 days')).toBeTruthy();
    expect(screen.getByText('16.6 cm')).toBeTruthy();
  });

  it('reserves the snow now panel while weather loads', () => {
    render(<ResortDetail view={{ ...view, conditions: null }} weather={{ status: 'loading' }} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByRole('heading', { name: 'Snow now' })).toBeTruthy();
    expect(screen.getByText('Loading weather…')).toBeTruthy();
    expect(screen.getAllByText('—')).toHaveLength(4);
  });

  it('shows the piste map and links to official and source pages', () => {
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByTestId('map')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Official website' }).getAttribute('href')).toBe('https://www.furano.jp/');
    expect(screen.getByRole('link', { name: 'SnowJapan' }).getAttribute('href')).toBe('https://www.snowjapan.com/x');
    expect(screen.queryByRole('link', { name: 'NAVITIME' })).toBeNull();
    expect(screen.getByText(/Checked Dec 7, 2026/)).toBeTruthy();
  });

  it('hides blocks without data (trail map image, about)', () => {
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.queryByRole('img', { name: /trail map/i })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'About' })).toBeNull();
  });

  it('shows the official trail map image and about block when present', () => {
    const rich = {
      ...view,
      resort: {
        ...resort,
        intro: { en: 'Big mountain, dry powder.', zhTW: '大山與乾粉雪。' },
        elevation: { base: 235, top: 1209 },
        stats: { runs: 28, lifts: 10 },
        factsSource: ['https://www.furano.jp/winter/', 'https://www.princehotels.co.jp/ski/furano/'],
        trailMap: { imageUrl: 'https://www.furano.jp/map.jpg', officialPage: 'https://www.furano.jp/map' },
      },
    };
    render(<ResortDetail weather={ready} view={rich} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByRole('img', { name: 'Furano Ski Area trail map' }).getAttribute('src')).toBe('https://www.furano.jp/map.jpg');
    expect(screen.getByText('Big mountain, dry powder.')).toBeTruthy();
    expect(screen.getByText('Base').nextElementSibling?.textContent).toBe('235 m');
    expect(screen.getByText('Summit').nextElementSibling?.textContent).toBe('1,209 m');
    expect(screen.getByText('Runs').nextElementSibling?.textContent).toBe('28');
    expect(screen.queryByText('Longest run')).toBeNull();
    expect(screen.getByRole('link', { name: 'princehotels.co.jp' }).getAttribute('href'))
      .toBe('https://www.princehotels.co.jp/ski/furano/');
  });

  it('points clearly to a PDF-only trail map, and says when there is none', () => {
    const pdfOnly = {
      ...view,
      resort: { ...resort, trailMap: { pdfUrl: 'https://sapporo-teine.com/map.pdf', officialPage: 'https://sapporo-teine.com/snow/course' } },
    };
    const { unmount } = render(<ResortDetail weather={ready} view={pdfOnly} lang="zh-TW" today="2026-12-07" backHref="#/" />);
    expect(screen.getByText('雪場在 sapporo-teine.com 以 PDF 提供雪道圖。')).toBeTruthy();
    expect(screen.getByRole('link', { name: /雪道圖（PDF）/ }).getAttribute('href')).toBe('https://sapporo-teine.com/map.pdf');
    expect(screen.getByRole('link', { name: /官方雪道圖/ }).getAttribute('href')).toBe('https://sapporo-teine.com/snow/course');
    unmount();
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByText(/publishes no trail map we could find/)).toBeTruthy();
  });

  it('shows the official course map first, credited to its site, then the runs map', () => {
    const withMap = {
      ...view,
      resort: {
        ...resort,
        trailMap: {
          imageUrl: 'https://media.kamui-skilinks.com/map.webp',
          pdfUrl: 'https://media.kamui-skilinks.com/map.pdf',
          officialPage: 'https://www.kamui-skilinks.com/courses/',
        },
      },
    };
    render(<ResortDetail weather={ready} view={withMap} lang="en" today="2026-12-07" backHref="#/" />);
    const img = screen.getByRole('img', { name: 'Furano Ski Area trail map' });
    expect(img.closest('a')?.getAttribute('href')).toBe('https://media.kamui-skilinks.com/map.webp');
    expect(screen.getByText(/Course map from/).textContent).toBe('Course map from www.kamui-skilinks.com · open full size');
    expect(screen.getByRole('link', { name: 'Trail map (PDF)' }).getAttribute('href')).toBe('https://media.kamui-skilinks.com/map.pdf');
    expect(screen.getByRole('heading', { name: 'Runs and lifts on the map' })).toBeTruthy();
  });

  it('draws OpenStreetMap runs with a colour legend when there are some', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) =>
      url === './data/pistes/furano.json'
        ? new Response(JSON.stringify({ runs: [{ difficulty: 'easy', line: [[43, 142], [43.1, 142.1]] }], lifts: [] }))
        : new Response('', { status: 404 })));
    render(<ResortDetail weather={ready} view={view} lang="zh-TW" today="2026-12-07" backHref="#/" />);
    const legend = await screen.findByRole('list', { name: '地圖上的雪道與纜車' });
    expect(legend.textContent).toBe('初級中級上級纜車');
    expect(screen.getByText(/© OpenStreetMap 貢獻者/)).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it('falls back to the OpenSnowMap note without saved runs', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    await waitFor(() => expect(screen.getByText('Runs and lifts from OpenStreetMap via OpenSnowMap.')).toBeTruthy());
    expect(screen.queryByRole('list', { name: 'Runs and lifts on the map' })).toBeNull();
    vi.unstubAllGlobals();
  });

  it('adds live cams, courses, tickets and access from the official site', async () => {
    const L = (en: string) => ({ en, zhTW: en });
    const details = {
      id: resort.id,
      checkedAt: '2026-12-07',
      liveCams: [{ label: L('Summit cam'), url: 'https://x.jp/cam' }],
      courses: [{ name: 'D1', level: 'beginner', lengthM: 795 }],
      coursesSource: 'https://x.jp/courses',
      access: { car: L('2 h from Sapporo'), source: 'https://x.jp/access' },
      tickets: { season: '2026-27', rows: [{ type: 'day', label: L('1-day pass'), adult: 6800 }], source: 'https://x.jp/tickets' },
    };
    vi.stubGlobal('fetch', (url: string) =>
      Promise.resolve(url.includes('/details/') ? new Response(JSON.stringify(details)) : new Response('', { status: 404 })),
    );
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Lift tickets' })).toBeTruthy());
    expect(screen.getByRole('link', { name: /Summit cam/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Courses' })).toBeTruthy();
    expect(screen.getByText('¥6,800')).toBeTruthy();
    expect(screen.getByText('2 h from Sapporo')).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it('offers directions even without details', () => {
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByRole('link', { name: /Directions in Google Maps/ })).toBeTruthy();
  });

  it('shows not found for an unknown resort', () => {
    render(<ResortDetail weather={ready} view={undefined} lang="en" today="2026-12-07" backHref="#/" />);
    expect(screen.getByText('Resort not found.')).toBeTruthy();
  });
});

describe('ResortDetail weather outlook', () => {
  const days = Array.from({ length: 29 }, (_, i) => new Date(Date.parse('2026-11-23') + i * 864e5).toISOString().slice(0, 10));
  const forecastBody = {
    current: { time: '2026-12-07T14:45', temperature_2m: -2.9, apparent_temperature: -6.6, weather_code: 73, wind_speed_10m: 12, wind_direction_10m: 315, relative_humidity_2m: 64 },
    daily: {
      time: days, weather_code: days.map(() => 71), temperature_2m_max: days.map(() => -1), temperature_2m_min: days.map(() => -8),
      snowfall_sum: days.map(() => 2), precipitation_sum: days.map(() => 2), wind_gusts_10m_max: days.map(() => 30),
    },
  };
  const ok = (body: unknown) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) } as Response);
  const deps = (fetchFn: (u: string) => Promise<Response>) => ({ fetchFn, storage: null, now: () => new Date('2026-12-07T05:00:00Z') });

  it('shows current weather, the next 14 days and official links', async () => {
    const fetchFn = (u: string) => (u.includes('archive') ? Promise.resolve({ ok: false, status: 503 } as Response) : ok(forecastBody));
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" outlookDeps={deps(fetchFn)} />);
    expect(await screen.findByText('Snow')).toBeTruthy();
    expect(screen.getByText(/Wind 12 km\/h from the northwest/)).toBeTruthy();
    const next = screen.getByText('Next 14 days').closest('.compare')!;
    expect(next.textContent).toContain('28 cm');
    expect(next.textContent).toContain('No normal to compare');
    expect(screen.getByRole('img', { name: 'Daily snowfall, last 14 days and next 14' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /JMA snow depth/ }).getAttribute('href')).toMatch(/^https:\/\/www\.jma\.go\.jp\/bosai\/snow\/#lat:/);
    expect(screen.getByRole('link', { name: /Windy/ }).getAttribute('href')).toContain('windy.com');
  });

  it('says so when the forecast fails, and still links official forecasts', async () => {
    const fetchFn = () => Promise.resolve({ ok: false, status: 500 } as Response);
    render(<ResortDetail weather={ready} view={view} lang="zh-TW" today="2026-12-07" backHref="#/" outlookDeps={deps(fetchFn)} />);
    expect(await screen.findByText('目前無法載入預報。')).toBeTruthy();
    expect(screen.getByRole('link', { name: /日本氣象廳 雨雪雷達/ })).toBeTruthy();
  });
});

describe('ResortDetail course on the map', () => {
  afterEach(() => {
    pistes.loadPistes.mockImplementation((...a: unknown[]) => pistes.real.fn!(...a));
  });

  it('highlights the runs of a picked course and clears them again', async () => {
    const line: [number, number][] = [[43.3, 142.3], [43.31, 142.31]];
    pistes.loadPistes.mockImplementation(() =>
      Promise.resolve({ runs: [{ name: 'Panorama', difficulty: 'easy', line }, { name: 'North Wall', difficulty: 'expert', line }, { name: 'パノラマ', difficulty: 'easy', line }, { name: 'Panorama', difficulty: 'easy', line }], lifts: [] }) as never,
    );
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    const map = screen.getByTestId('map');
    fireEvent.click(await screen.findByRole('button', { name: /^Panorama/ }));
    // Both pieces named Panorama; the Japanese-named run is a different course.
    expect(map.getAttribute('data-highlight')).toBe('0,3');
    expect(screen.getByText('Showing Panorama')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show all runs' }));
    expect(map.getAttribute('data-highlight')).toBe('');
  });

  it('says who the resort suits, from the runs drawn on the map', async () => {
    const line: [number, number][] = [[43.3, 142.3], [43.31, 142.31]];
    pistes.loadPistes.mockImplementation(() =>
      Promise.resolve({ runs: [{ name: 'A', difficulty: 'easy', line }, { name: 'B', difficulty: 'easy', line }, { name: 'C', difficulty: 'novice', line }], lifts: [] }) as never,
    );
    render(<ResortDetail weather={ready} view={view} lang="en" today="2026-12-07" backHref="#/" />);
    expect(await screen.findByText('Best for: First day on snow, Snowplough turns')).toBeTruthy();
    // Folded until asked for.
    expect(screen.getByText('Who it suits').closest('details')?.open).toBe(false);
  });
});
