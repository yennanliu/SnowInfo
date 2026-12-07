import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { commandFor, DEFAULT_QUERY, promptFor } from '../components/SkillDemo';
import { makeResort } from '../test/fixtures';
import { AiPlanner } from './AiPlanner';

const fit = { firstTimer: 3, snowplough: 3, sTurns: 2, carving: 2, steeps: 1, expert: 0 } as const;
const DATA: Record<string, unknown> = {
  'resorts.json': [
    makeResort({ id: 'teine', name: { ja: 'テイネ', en: 'Sapporo Teine', zhTW: '札幌手稻' }, location: { lat: 43.08, lon: 141.2 }, profile: { source: 'official', fit, features: ['night', 'bus'] } }),
    makeResort({ id: 'far', name: { ja: '遠い', en: 'Far Away' }, location: { lat: 43.8, lon: 142.4 }, profile: { source: 'osm', fit, features: [] } }),
    makeResort({ id: 'tiny', name: { ja: '小さい', en: 'Tiny Hill' } }),
  ],
  'conditions.json': { fetchedAt: '2026-12-07T02:00:00Z', conditions: { teine: { snowDepthCm: 60, snowfall7dCm: 20, forecast3dCm: 5, tempC: -4, daily: [] } } },
  'status-overrides.json': [],
  'details/teine.json': {
    id: 'teine', checkedAt: '2026-12-01', liveCams: [], courses: [],
    tickets: { season: '2026-27', source: 'https://teine.example/price', rows: [{ type: 'day', label: { en: '1-day', zhTW: '一日券' }, adult: 6500 }] },
    bus: { season: '2026-27', source: 'https://teine.example/bus', routes: [{ operator: { en: 'Chuo Bus', zhTW: '中央巴士' }, from: { en: 'Sapporo Station', zhTW: '札幌站' }, adult: 800, minutes: 50, reservation: true, url: 'https://bus.example' }] },
  },
};

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const path = url.replace(/^.*\/data\//, '');
    return path in DATA ? new Response(JSON.stringify(DATA[path])) : new Response('', { status: 404 });
  }));
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AiPlanner', () => {
  it('explains the skill and offers the download and the source', () => {
    render(<AiPlanner lang="en" today="2026-12-15" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Plan your ski trip with an AI assistant' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '⬇ Download the skill' }).getAttribute('href')).toBe('./snowinfo-trip-planner.zip');
    expect(screen.getByRole('link', { name: /Skill on GitHub/ }).getAttribute('href')).toMatch(/\.agents\/skills\/snowinfo-trip-planner$/);
    expect(screen.getByRole('heading', { name: 'Data audit' })).toBeTruthy();
  });

  it('runs the real helper on the site data: cheapest day from Sapporo for beginners', async () => {
    render(<AiPlanner lang="en" today="2026-12-15" />);
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('rowheader')[0]!.textContent)).toEqual(['Sapporo Teine', 'Far Away']);
    // Pass ¥6,500 + bus ¥800 each way.
    expect(within(rows[0]!).getByText('¥8,100')).toBeTruthy();
    expect(within(rows[0]!).getByText(/Reservation needed/)).toBeTruthy();
    expect(screen.getByText('2 resorts match; the first 2 are shown.')).toBeTruthy();
  });

  it('shows the question to ask, the command and the raw text the AI reads', async () => {
    render(<AiPlanner lang="en" today="2026-12-15" />);
    await screen.findByRole('table');
    expect(screen.getByText('node scripts/snowinfo.mjs find --from sapporo --level firstTimer --sort cost')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Night skiing' }));
    expect(screen.getByText(/--level firstTimer --feature night --sort cost/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'As the AI sees it' }));
    expect(await screen.findByText(/\| Resort \| Status today \|/)).toBeTruthy();
  });

  it('audits a resort’s data from its row', async () => {
    render(<AiPlanner lang="en" today="2026-12-07" />);
    const table = await screen.findByRole('table');
    fireEvent.click(within(table).getAllByRole('button', { name: 'Audit' })[0]!);
    expect(await screen.findByText(/How sure is the data for Sapporo Teine: \d+\/100/)).toBeTruthy();
    expect(screen.getByText('Ticket prices')).toBeTruthy();
    expect(screen.getAllByRole('img', { name: 'High confidence' }).length).toBeGreaterThan(0);
  });

  it('switches setup instructions per assistant', () => {
    render(<AiPlanner lang="zh-TW" today="2026-12-15" />);
    expect(screen.getByText('cp -r .agents/skills/snowinfo-trip-planner ~/.claude/skills/')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Gemini CLI' }));
    expect(screen.getByRole('tab', { name: 'Gemini CLI' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('gemini skills link .agents/skills/snowinfo-trip-planner')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Claude App' }));
    expect(screen.getByRole('link', { name: /snowinfo-trip-planner\.zip/ })).toBeTruthy();
  });
});

describe('demo prompt and command', () => {
  it('builds both from the choices, in either language', () => {
    const q = { ...DEFAULT_QUERY, date: '2027-02-10', features: ['night' as const] };
    expect(commandFor(q)).toBe('node scripts/snowinfo.mjs find --from sapporo --date 2027-02-10 --level firstTimer --feature night --sort cost');
    expect(promptFor(q, 'en')).toBe('Using SnowInfo, which ski resorts should I go to? Details: staying in Sapporo; skiing on 2027-02-10; good for First day on snow; with Night skiing; cheapest day including the bus. Include how to get there, the cost, and how sure you are about each fact.');
    expect(promptFor(q, 'zh-TW')).toMatch(/^請用 SnowInfo 幫我找滑雪場。條件：住在札幌；2027-02-10 滑雪；適合第一次滑雪；要有夜間滑雪；/);
    expect(commandFor({ ...DEFAULT_QUERY, from: '', levels: [] })).toBe('node scripts/snowinfo.mjs find --sort cost');
  });
});

it('waits for nothing it does not need', async () => {
  render(<AiPlanner lang="en" today="2026-12-15" />);
  await waitFor(() => expect(screen.queryByText('Running the helper…')).toBeNull());
});
