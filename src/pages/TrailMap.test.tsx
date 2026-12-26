import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import type { ResortDetails } from '../data/details';
import type { PisteData } from '../data/pistes';
import type { SkiGraph } from '../data/skiGraph';
import type { ResortView } from '../filters';
import { makeResort } from '../test/fixtures';
import { TrailMap } from './TrailMap';

type MapProps = {
  highlight?: number[]; pisteNames?: boolean; runName?: (r: unknown, i: number) => string; pisteData?: PisteData | null;
  tilt?: boolean; route?: { kind: string }[]; stops?: { label: string; title: string }[]; onPick?: (p: [number, number]) => void;
};
vi.mock('../components/ResortMap', () => ({
  ResortMap: ({ highlight, pisteNames, runName, pisteData, tilt, route, stops, onPick }: MapProps) => (
    <div
      data-testid="map"
      data-tilt={String(Boolean(tilt))}
      data-route={(route ?? []).map((s) => s.kind).join(',')}
      data-stops={(stops ?? []).map((s) => `${s.label} ${s.title}`).join('|')}
      data-picking={String(Boolean(onPick))}
      // A tap on the map: near the top station in the test graph.
      onClick={() => onPick?.([43.0101, 141.2])}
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
    id: 'teine', name: { ja: 'サッポロテイネ', en: 'Sapporo Teine', zhTW: '札幌手稻' }, hasRoutes: true,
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

describe('TrailMap route planner', () => {
  // Pair 1 from the base (node 0) to the top (node 1); 北かべ (expert) and an easy unnamed run back down.
  const graph: SkiGraph = {
    nodes: [[43, 141.2, 300], [43.01, 141.2, 800], [43.005, 141.21, 550]],
    edges: [
      { kind: 'lift', from: 0, to: 1, way: 1, name: 'Pair 1', liftType: 'chair_lift', lengthM: 1100, dropM: -500, minutes: 8, line: [[43, 141.2], [43.01, 141.2]] },
      { kind: 'run', from: 1, to: 0, way: 2, name: '北かべ', difficulty: 'expert', lengthM: 1200, dropM: 500, minutes: 3, line: [[43.01, 141.2], [43, 141.2]] },
      { kind: 'run', from: 1, to: 2, way: 3, difficulty: 'easy', lengthM: 900, dropM: 250, minutes: 3, line: [[43.01, 141.2], [43.005, 141.21]] },
      { kind: 'run', from: 2, to: 0, way: 3, difficulty: 'easy', lengthM: 900, dropM: 250, minutes: 3, line: [[43.005, 141.21], [43, 141.2]] },
    ],
  };
  const withGraph = (g: SkiGraph | null = graph) => ({ ...loaders(), graph: vi.fn(async () => g) });
  const openRoutes = async (lang: 'en' | 'zh-TW' = 'en') => {
    render(<TrailMap view={view} lang={lang} loaders={withGraph()} />);
    fireEvent.click(await screen.findByRole('button', { name: lang === 'en' ? 'Routes' : '路線' }));
  };
  const choose = (label: string, option: RegExp) => {
    const select = screen.getByLabelText(label) as HTMLSelectElement;
    const value = [...select.options].find((o) => option.test(o.textContent ?? ''))!.value;
    fireEvent.change(select, { target: { value } });
  };
  const steps = () => within(screen.getByRole('list', { name: /Route steps|路線步驟/ })).getAllByRole('listitem').map((li) => li.querySelector('.route-step__title')?.textContent);

  it('has no Routes tab without a ski graph, and asks for none where the resort is not flagged', async () => {
    render(<TrailMap view={view} lang="en" loaders={withGraph(null)} />);
    await screen.findByRole('searchbox', { name: 'Find a run' });
    expect(screen.queryByRole('button', { name: 'Routes' })).toBeNull();
    const honshu = withGraph();
    const { hasRoutes: _flag, ...unflagged } = view.resort;
    void _flag;
    render(<TrailMap view={{ ...view, resort: { ...unflagged, id: 'zao' } }} lang="en" loaders={honshu} />);
    await waitFor(() => expect(honshu.pistes).toHaveBeenCalled());
    expect(honshu.graph).not.toHaveBeenCalled();
  });

  it('plans a route between two lift stations, lists its steps and draws it in 3D', async () => {
    await openRoutes();
    expect(screen.getByTestId('map').dataset.tilt).toBe('true');
    expect(screen.getByText(/Choose a start and an end/)).toBeTruthy();
    choose('Start', /Pair 1 · bottom · 300 m/);
    choose('End', /Pair 1 · top · 800 m/);
    expect(steps()).toEqual(['Take Pair 1']);
    expect(screen.getByText('About 8 min')).toBeTruthy();
    expect(screen.getByTestId('map').dataset.route).toBe('lift');
    expect(screen.getByTestId('map').dataset.stops).toBe('1 Take Pair 1');
    expect(document.querySelector('.route-step__meta')?.textContent).toBe('Chairlift · 1,100 m · ↑ 500 m · 8 min');
  });

  it('uses official run names, and keeps to easier runs when asked', async () => {
    await openRoutes();
    choose('Start', /top/);
    choose('End', /bottom/);
    expect(steps()).toEqual(['Ski Kitakabe (HZ-4)']);
    expect(screen.getByText(/Hardest run: Advanced/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Beginner runs only' }));
    expect(steps()).toEqual(['Ski an unnamed run']);
    expect(document.querySelector('.route-step__meta')?.textContent).toBe('Beginner · 1,800 m · ↓ 500 m · 6 min');
  });

  it('says when there is no route, and when the option had to be dropped', async () => {
    const steep: SkiGraph = { ...graph, edges: graph.edges.slice(0, 2) };
    render(<TrailMap view={view} lang="en" loaders={withGraph(steep)} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Routes' }));
    choose('Start', /top/);
    choose('End', /bottom/);
    fireEvent.click(screen.getByRole('button', { name: 'Avoid advanced runs' }));
    expect(screen.getByText(/no route with that option/)).toBeTruthy();
    expect(steps()).toEqual(['Ski Kitakabe (HZ-4)']);
    fireEvent.click(screen.getByRole('button', { name: 'Swap start and end' }));
    expect(steps()).toEqual(['Take Pair 1']);
  });

  it('says when the map data has no route at all', async () => {
    const oneWay: SkiGraph = { ...graph, edges: graph.edges.slice(0, 1) };
    render(<TrailMap view={view} lang="en" loaders={withGraph(oneWay)} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Routes' }));
    choose('Start', /top/);
    choose('End', /bottom/);
    expect(screen.getByText('The map data has no route between these two points.')).toBeTruthy();
    expect(screen.getByTestId('map').dataset.route).toBe('');
  });

  it('sets the start, then the end, from taps on the map', async () => {
    await openRoutes();
    const map = screen.getByTestId('map');
    expect(map.dataset.picking).toBe('false');
    choose('End', /bottom/);
    fireEvent.click(screen.getAllByRole('button', { name: 'Pick on the map' })[0]!);
    expect(screen.getByRole('status').textContent).toBe('Tap the map near a run or a lift.');
    expect(map.dataset.picking).toBe('true');
    fireEvent.click(map);
    expect((screen.getByLabelText('Start') as HTMLSelectElement).value).toBe('1');
    expect(map.dataset.picking).toBe('false');
    expect(steps()).toEqual(['Ski Kitakabe (HZ-4)']);
  });

  it('offers the recommended routes that work here, and shows one when it is picked', async () => {
    const picks = [
      { id: 'lap', title: { en: 'A beginner lap', zhTW: '初學者一圈' }, avoid: 'beginner' as const, points: [[43, 141.2], [43.01, 141.2], [43, 141.2]] as [number, number][] },
      { id: 'lost', title: { en: 'Nowhere', zhTW: '不存在' }, avoid: 'none' as const, points: [[44, 141.2], [43, 141.2]] as [number, number][] },
    ];
    render(<TrailMap view={view} lang="en" loaders={{ ...withGraph(), recommended: vi.fn(async () => picks) }} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Routes' }));
    const list = within(screen.getByRole('region', { name: 'Recommended routes' }));
    expect(list.getAllByRole('button').map((b) => b.textContent)).toEqual(['A beginner lap14 min · Lifts: 1']);
    fireEvent.click(list.getByRole('button', { name: /A beginner lap/ }));
    expect(steps()).toEqual(['Take Pair 1', 'Ski an unnamed run']);
    expect(screen.getByTestId('map').dataset.route).toBe('lift,run');
    // Choosing your own ends goes back to the planner.
    choose('Start', /top/);
    choose('End', /bottom/);
    expect(list.getByRole('button', { name: /A beginner lap/ }).getAttribute('aria-pressed')).toBe('false');
    expect(steps()).toEqual(['Ski Kitakabe (HZ-4)']);
  });

  it('writes the steps in Traditional Chinese and goes back to the run list', async () => {
    await openRoutes('zh-TW');
    choose('起點', /山麓站/);
    choose('終點', /山頂站/);
    expect(steps()).toEqual(['搭 Pair 1']);
    expect(screen.getByText('約 8 分鐘')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '雪道與纜車' }));
    expect(screen.getByRole('searchbox', { name: '搜尋雪道' })).toBeTruthy();
    expect(screen.getByTestId('map').dataset.route).toBe('');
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
