import { fireEvent, render, screen, within } from '@testing-library/preact';
import type { HistoryResponse } from '../data/outlook';
import { buildSeasonHistory, parseSeason, windowNormal } from '../data/seasonHistory';
import { SeasonSummary } from './SeasonSummary';
import { WinterChart } from './WinterChart';

const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);
function archive(from: string, to: string, snowCm: number, deep: (d: string) => boolean): HistoryResponse {
  const time: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) time.push(d);
  const hours = time.flatMap((d) => [`${d}T00:00`, `${d}T12:00`]);
  return {
    daily: { time, snowfall_sum: time.map(() => snowCm), temperature_2m_max: time.map(() => 0), temperature_2m_min: time.map(() => -6) },
    hourly: { time: hours, snow_depth: hours.map((h) => (deep(h.slice(0, 10)) ? 0.6 : 0)) },
  };
}
const pastSeason = (y: number, deepFrom: string, cm: number) =>
  parseSeason(archive(`${y}-11-01`, `${y + 1}-03-31`, cm, (d) => d >= deepFrom), y);
const past = [pastSeason(2025, '2025-12-10', 2), pastSeason(2024, '2024-12-20', 1), pastSeason(2023, '2023-11-30', 3)];
const thisSeason = parseSeason(archive('2026-10-01', '2026-12-07', 2, () => false), 2026);
const normals = { seasons: 10, byDay: Array.from({ length: 243 }, () => ({ snowCm: 2, tMax: 0, tMin: -6 })), cum: [] };
const history = buildSeasonHistory(thisSeason, past, normals, [], 2026, '2026-12-07');
const resort = { season: { plannedOpen: '2026-12-19', plannedClose: '2027-03-22', approximate: false }, availability: 'planned' as const };

describe('WinterChart', () => {
  it('compares this season with each of the last three and the normal', () => {
    render(<WinterChart history={history} lang="en" />);
    expect(screen.getByText('November to March: this season against the last 3 seasons')).toBeTruthy();
    const seasons = screen.getByRole('group', { name: 'Seasons to show' });
    expect(within(seasons).getAllByRole('checkbox').map((c) => c.parentElement!.textContent)).toEqual([
      'This season (2026-27)', '2025-26', '2024-25', '2023-24', 'Normal (10 seasons)',
    ]);
    expect(windowNormal(normals).snowCm).toHaveLength(151);
  });

  it('switches what it shows and reads out every season for a day', () => {
    render(<WinterChart history={history} lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'Snow depth' }));
    const chart = screen.getByRole('img', { name: 'Snow depth (model), in cm, Nov–Mar' });
    expect(screen.getByText(/grid cell/)).toBeTruthy();
    // Today is December 7; one day back is December 6.
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    expect(screen.getByText('Dec 6 · This season (2026-27) 0 cm · 2025-26 0 cm · 2024-25 0 cm · 2023-24 60 cm')).toBeTruthy();
  });

  it('hides a season and narrows the months', () => {
    render(<WinterChart history={history} lang="en" />);
    fireEvent.click(screen.getByRole('checkbox', { name: '2024-25' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'From' }), { target: { value: '1' } });
    const chart = screen.getByRole('img', { name: 'Snowfall since November 1, in cm, Jan–Mar' });
    fireEvent.keyDown(chart, { key: 'Home' });
    const text = screen.getByText(/^Jan 1 ·/).textContent!;
    expect(text).toContain('2025-26 124 cm');
    expect(text).not.toContain('2024-25');
    // The end month can't be before the start month.
    fireEvent.change(screen.getByRole('combobox', { name: 'to' }), { target: { value: '12' } });
    expect((screen.getByRole('combobox', { name: 'From' }) as HTMLSelectElement).value).toBe('12');
  });

  it('shows the months as a table', () => {
    render(<WinterChart history={history} lang="zh-TW" />);
    fireEvent.click(screen.getByRole('button', { name: '以月份表格顯示' }));
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows.map((r) => r.textContent)).toEqual([
      '雪季11月12月1月2月3月',
      '本季（2026-27）60 cm14 cm———',
      '2025-2660 cm62 cm62 cm56 cm62 cm',
      '2024-2530 cm31 cm31 cm28 cm31 cm',
      '2023-2490 cm93 cm93 cm84 cm93 cm',
      '常年平均（10 季）60 cm62 cm62 cm56 cm62 cm',
    ]);
  });
});

describe('SeasonSummary', () => {
  it('says when the resort opens, when the snow is usually deep enough and how this season compares', () => {
    render(<SeasonSummary history={history} resort={resort} today="2026-12-07" lang="en" />);
    expect(screen.getByText(
      'Planned to open on Dec 19, in 12 days. In the last 3 seasons the snow was usually 30 cm deep, enough to open, by about Dec 10. ' +
      'Snowfall so far is 100% of the same date in the last 3 seasons: about usual.',
    )).toBeTruthy();
    const [opening, length, snow] = screen.getAllByRole('term').map((dt) => dt.parentElement!.textContent);
    expect(opening).toBe('OpeningDec 19Opens in 12 daysSnow usually 30 cm deep by Dec 102025-26: Dec 10 · 2024-25: Dec 20 · 2023-24: Nov 30');
    expect(length).toBe('Season length94 daysPlanned Dec 19 to Mar 22Snow 30 cm+ deep on 112 days a winter, Nov–Mar (average of 3 seasons)2025-26: 112 · 2024-25: 102 · 2023-24: 122');
    expect(snow).toContain('Snowfall since November 1');
    expect(snow).toContain('74 cm');
  });

  it('works without planned dates, in Chinese', () => {
    render(<SeasonSummary history={history} resort={{ season: null, availability: 'unconfirmed' }} today="2026-12-07" lang="zh-TW" />);
    expect(screen.getByText(/^過去 3 季，積雪通常在 12月10日 前後達到可開場的 30 cm。/)).toBeTruthy();
    expect(screen.getAllByText('尚無預定日期')).toHaveLength(2);
  });
});
