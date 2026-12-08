import { fireEvent, render, screen, within } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { CompareButton, CompareTray } from '../components/CompareButton';
import { CompareContext } from '../compareContext';
import { toggleCompare } from '../data/compare';
import type { ResortDetails } from '../data/details';
import type { ResortView } from '../filters';
import { makeResort } from '../test/fixtures';
import { Compare } from './Compare';

const fit = { firstTimer: 3, snowplough: 3, sTurns: 2, carving: 1, steeps: 0, expert: 0 } as const;
const cond = (depth: number, summit?: number) => ({
  snowDepthCm: depth, snowfall7dCm: 10, forecast3dCm: 5, tempC: -4, daily: [], fetchedAt: '',
  ...(summit ? { base: { elevationM: 350, snowDepthCm: depth, snowfall7dCm: 10, forecast3dCm: 5, tempC: -3 }, summit: { elevationM: 990, snowDepthCm: summit, snowfall7dCm: 25, forecast3dCm: 9, tempC: -10 } } : {}),
});
const status = { status: 'open' as const, source: 'estimated' as const };
const VIEWS: ResortView[] = [
  { resort: makeResort({ id: 'teine', name: { ja: 'テイネ', en: 'Sapporo Teine', zhTW: '札幌手稻' }, location: { lat: 43.08, lon: 141.2 }, stats: { runs: 15, lifts: 9, longestRunKm: 6 }, profile: { source: 'official', fit, features: ['night', 'bus'] } }), conditions: cond(60, 120), status },
  { resort: makeResort({ id: 'furano', name: { ja: '富良野', en: 'Furano Ski Area' }, elevation: { base: 235, top: 1074 }, stats: { runs: 28, lifts: 11 } }), conditions: cond(80), status },
  { resort: makeResort({ id: 'tiny', name: { ja: '小さい', en: 'Tiny Hill' } }), conditions: null, status },
];
const DETAILS: Record<string, ResortDetails> = {
  teine: {
    id: 'teine', checkedAt: '2026-12-01', liveCams: [], courses: [],
    tickets: { season: '2026-27', source: 'https://x', rows: [{ type: 'day', label: { en: '1-day', zhTW: '一日券' }, adult: 6500 }] },
    bus: { season: '2026-27', source: 'https://x', routes: [{ operator: { en: 'Chuo Bus', zhTW: '中央巴士' }, from: { en: 'Sapporo Station', zhTW: '札幌站' }, adult: 800, minutes: 50, reservation: true, url: 'https://x' }] },
  },
  furano: { id: 'furano', checkedAt: '2026-12-01', liveCams: [], courses: [], tickets: { source: 'https://x', rows: [{ type: 'day', label: { en: '1-day', zhTW: '一日券' }, adult: 7900 }] } },
};
const load = async (id: string) => DETAILS[id] ?? null;

function Harness({ initial, children }: { initial: string[]; children: preact.ComponentChildren }) {
  const [ids, setIds] = useState(initial);
  return <CompareContext.Provider value={{ ids, toggle: (id) => setIds((x) => toggleCompare(x, id)), set: setIds }}>{children}</CompareContext.Provider>;
}

const rowCells = (name: RegExp) => within(screen.getByRole('row', { name })).getAllByRole('cell').map((c) => c.textContent);

describe('Compare', () => {
  it('sets the picked resorts side by side and marks the best of each row', async () => {
    render(<Harness initial={['teine', 'furano']}><Compare views={VIEWS} lang="en" load={load} /></Harness>);
    expect(screen.getAllByRole('columnheader').map((h) => within(h).getByRole('link').textContent)).toEqual(['Sapporo Teine', 'Furano Ski Area']);
    expect(rowCells(/^Snow depth \(estimated\)/)).toEqual(['60 cm', '80 cm ★ (best of these)']);
    expect(rowCells(/at the summit/)).toEqual(['120 cm', '—']);
    expect(rowCells(/Elevation/)).toEqual(['350–990 m', '235–1,074 m']);
    expect(rowCells(/Good for/)).toEqual(['First day on snowSnowplough turnsLinked S-turns', '—']);
    expect(await screen.findByText('¥6,500')).toBeTruthy();
    expect(rowCells(/day pass/)).toEqual(['¥6,500 ★ (best of these)2026-27 price', '¥7,900season not stated']);
    expect(rowCells(/Bus from Sapporo/)).toEqual(['¥800 · 50 minSapporo Station · book ahead', '—']);
    expect(rowCells(/From Sapporo \(straight/)[0]).toMatch(/^\d+ km ★/);
  });

  it('measures distance and buses from the city you choose', async () => {
    render(<Harness initial={['teine', 'furano']}><Compare views={VIEWS} lang="en" load={load} /></Harness>);
    const from = screen.getByRole('combobox', { name: /Travel from/ }) as HTMLSelectElement;
    expect(from.value).toBe('sapporo');
    expect(await screen.findByText('¥6,500')).toBeTruthy();
    fireEvent.change(from, { target: { value: 'tokyo' } });
    expect(rowCells(/Bus from Tokyo/)).toEqual(['—', '—']);
    expect(Number(rowCells(/From Tokyo \(straight/)[0]!.split(' ')[0])).toBeGreaterThan(800);
  });

  it('adds and removes resorts', () => {
    render(<Harness initial={['teine']}><Compare views={VIEWS} lang="en" load={load} /></Harness>);
    fireEvent.change(screen.getByRole('combobox', { name: /Add a resort/ }), { target: { value: 'tiny' } });
    expect(screen.getByRole('link', { name: 'Tiny Hill' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove: Sapporo Teine' }));
    expect(screen.queryByRole('link', { name: 'Sapporo Teine' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Remove: Tiny Hill' }));
    expect(screen.getByText(/Pick 2 to 4 resorts/)).toBeTruthy();
  });

  it('speaks Chinese', () => {
    render(<Harness initial={['teine', 'furano']}><Compare views={VIEWS} lang="zh-TW" load={load} /></Harness>);
    expect(screen.getByRole('heading', { level: 1, name: '雪場比較' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '札幌手稻' })).toBeTruthy();
  });
});

describe('CompareButton and tray', () => {
  it('toggles a resort, fills up at four, and links to the comparison', () => {
    render(
      <Harness initial={['a', 'b', 'c']}>
        <CompareButton id="teine" name="Sapporo Teine" lang="en" />
        <CompareButton id="furano" name="Furano" lang="en" />
        <CompareTray lang="en" />
      </Harness>,
    );
    const teine = screen.getByRole('button', { name: /Compare: Sapporo Teine/ });
    expect(teine.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(teine);
    expect(teine.getAttribute('aria-pressed')).toBe('true');
    expect((screen.getByRole('button', { name: /Compare: Furano/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('link', { name: 'Compare 4 resorts →' }).getAttribute('href')).toBe('#/compare?ids=a,b,c,teine');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByRole('link', { name: /Compare \d resorts/ })).toBeNull();
  });
});
