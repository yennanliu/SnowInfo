import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import type { ResortDetails } from '../data/details';
import type { PisteData } from '../data/pistes';
import type { ResortView } from '../filters';
import { makeResort } from '../test/fixtures';
import { TrailMap } from './TrailMap';

type MapProps = { highlight?: number[]; pisteNames?: boolean; runName?: (r: unknown, i: number) => string; pisteData?: PisteData | null };
vi.mock('../components/ResortMap', () => ({
  ResortMap: ({ highlight, pisteNames, runName, pisteData }: MapProps) => (
    <div
      data-testid="map"
      data-highlight={(highlight ?? []).join(',')}
      data-names={pisteNames ? (pisteData?.runs ?? []).map((r, i) => runName?.(r, i) ?? '').join('|') : ''}
    />
  ),
}));

const north = (lat: number, steps: number): [number, number][] =>
  Array.from({ length: steps + 1 }, (_, i) => [lat + i * 0.001, 141.2]);

const pistes: PisteData = {
  runs: [
    { name: 'パノラマ', difficulty: 'easy', line: north(43, 5) },
    { name: '北かべ', difficulty: 'expert', line: north(43.02, 10) },
    { name: '北かべ', difficulty: 'expert', line: north(43.03, 2) },
    { difficulty: 'intermediate', line: north(43.04, 3) },
  ],
  lifts: [{ name: 'Pair 1', type: 'chair_lift', line: north(43.05, 4) }, { type: 'gondola', line: north(43.06, 9) }],
};
const details: ResortDetails = {
  id: 'teine', checkedAt: '2026-12-07', liveCams: [],
  courses: [{ name: '北かべ', nameEn: 'Kitakabe (HZ-4)', nameZhTW: '北壁' }],
  coursesSource: 'https://sapporo-teine.com/snow/course',
};
const view: ResortView = {
  resort: makeResort({
    id: 'teine', name: { ja: 'サッポロテイネ', en: 'Sapporo Teine', zhTW: '札幌手稻' },
    trailMap: { pdfUrl: 'https://sapporo-teine.com/map.pdf', officialPage: 'https://sapporo-teine.com/snow/course' },
  }),
  status: { status: 'open', source: 'estimated' },
  conditions: null,
};
const loaders = (p: PisteData | null = pistes, d: ResortDetails | null = details) => ({
  pistes: vi.fn(async () => p),
  details: vi.fn(async () => d),
});

describe('TrailMap', () => {
  it('names the page and links back to the resort', async () => {
    render(<TrailMap view={view} lang="zh-TW" loaders={loaders()} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('札幌手稻 雪道地圖');
    expect(screen.getByRole('link', { name: '← 札幌手稻' }).getAttribute('href')).toBe('#/resort/teine');
    await waitFor(() => expect(document.title).toBe('札幌手稻 雪道地圖 — SnowInfo'));
  });

  it('shows totals: named runs, lifts, kilometres and the longest run', async () => {
    render(<TrailMap view={view} lang="en" loaders={loaders()} />);
    const stat = async (label: string) => (await screen.findByText(label)).nextElementSibling?.textContent;
    expect(await stat('Named runs')).toBe('2');
    expect(await stat('Lifts')).toBe('2');
    expect(await stat('Runs in total')).toBe('2.2 km');
    expect(await stat('Longest run')).toBe('1,334 m');
  });

  it('lists runs with official names in the reader’s language and writes them on the map', async () => {
    render(<TrailMap view={view} lang="zh-TW" loaders={loaders()} />);
    const list = await screen.findByRole('complementary', { name: '雪道' });
    const runs = within(list).getAllByRole('button', { pressed: false }).filter((b) => b.classList.contains('trail-run'));
    expect(runs.map((b) => b.querySelector('.trail-run__name')?.firstChild?.textContent)).toEqual(['パノラマ', '北壁']);
    expect(runs[1]!.querySelector('.trail-run__local')?.textContent).toBe('北かべ');
    expect(screen.getByTestId('map').dataset.names).toBe('パノラマ|北壁|北壁|');
  });

  it('highlights every piece of a run when it is picked, and clears it again', async () => {
    render(<TrailMap view={view} lang="en" loaders={loaders()} />);
    const run = await screen.findByRole('button', { name: /Kitakabe/ });
    fireEvent.click(run);
    expect(screen.getByTestId('map').dataset.highlight).toBe('1,2');
    expect(screen.getByRole('status').textContent).toContain('Kitakabe (HZ-4)');
    fireEvent.click(screen.getByRole('button', { name: 'Show all runs' }));
    expect(screen.getByTestId('map').dataset.highlight).toBe('');
  });

  it('filters runs by name and by level', async () => {
    render(<TrailMap view={view} lang="en" loaders={loaders()} />);
    const search = await screen.findByRole('searchbox', { name: 'Find a run' });
    fireEvent.input(search, { target: { value: 'kita' } });
    expect(screen.getByRole('heading', { name: /Runs/ }).textContent).toContain('(1)');
    fireEvent.input(search, { target: { value: 'zzz' } });
    expect(screen.getByText('No run matches.')).toBeTruthy();
    fireEvent.input(search, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Beginner' }));
    expect(screen.getByRole('heading', { name: /Runs/ }).textContent).toContain('(1)');
  });

  it('lists lifts with their type', async () => {
    render(<TrailMap view={view} lang="en" loaders={loaders()} />);
    fireEvent.click(await screen.findByText('Lifts (2)'));
    expect(screen.getByText('Pair 1')).toBeTruthy();
    expect(screen.getAllByText(/Gondola · /)).toHaveLength(1);
  });

  it('links the official map and credits OpenStreetMap', async () => {
    render(<TrailMap view={view} lang="en" loaders={loaders()} />);
    expect(screen.getByRole('link', { name: 'Trail map (PDF)' }).getAttribute('href')).toBe('https://sapporo-teine.com/map.pdf');
    expect(screen.getByRole('link', { name: '© OpenStreetMap' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Improve this area on OpenStreetMap' }).getAttribute('href')).toMatch(/^https:\/\/www\.openstreetmap\.org\/#map=15\//);
  });

  it('says so when OpenStreetMap has no runs here', async () => {
    render(<TrailMap view={view} lang="en" loaders={loaders(null, null)} />);
    expect(await screen.findByText(/No runs are mapped in OpenStreetMap here yet/)).toBeTruthy();
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('stops loading when a loader fails', async () => {
    const failing = { pistes: () => Promise.reject(new Error('offline')), details: () => Promise.reject(new Error('offline')) };
    render(<TrailMap view={view} lang="en" loaders={failing} />);
    expect(await screen.findByText(/No runs are mapped in OpenStreetMap here yet/)).toBeTruthy();
  });

  it('says the resort was not found', () => {
    render(<TrailMap view={undefined} lang="en" loaders={loaders()} />);
    expect(screen.getByText(/not found|couldn’t find|No resort/i)).toBeTruthy();
  });
});

describe('TrailMap on a phone', () => {
  afterEach(() => {
    document.documentElement.classList.remove('has-pseudo-full');
  });

  it('names each difficulty with its length in a key that never cuts the words', async () => {
    render(<TrailMap view={view} lang="en" loaders={loaders()} />);
    const key = await screen.findByRole('list', { name: 'Length by level' });
    expect(within(key).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringMatching(/^Beginner \d/),
      expect.stringMatching(/^Intermediate \d/),
      expect.stringMatching(/^Advanced \d/),
    ]);
  });

  it('fills the screen without the full-screen API (iPhone Safari), and Escape or the button leaves', async () => {
    // jsdom, like iPhone Safari, has no document.fullscreenEnabled.
    render(<TrailMap view={view} lang="en" loaders={loaders()} />);
    const wrap = document.querySelector('.trail-map')!;
    fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
    expect(wrap.classList.contains('trail-map--pseudo-full')).toBe(true);
    expect(document.documentElement.classList.contains('has-pseudo-full')).toBe(true);
    expect(screen.getByRole('button', { name: 'Exit full screen' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(wrap.classList.contains('trail-map--pseudo-full')).toBe(false);
    expect(document.documentElement.classList.contains('has-pseudo-full')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Exit full screen' }));
    expect(wrap.classList.contains('trail-map--pseudo-full')).toBe(false);
  });
});
