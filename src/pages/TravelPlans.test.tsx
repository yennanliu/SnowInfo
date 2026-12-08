import { render, screen, within } from '@testing-library/preact';
import type { TripPlan } from '../data/plans';
import { makeResort } from '../test/fixtures';
import { TravelPlans } from './TravelPlans';

const PLAN: TripPlan = {
  id: 'sapporo-teine-2027-01-28',
  title: { en: 'Sapporo Teine: 5 days of skiing', zhTW: '札幌手稻 Teine 5 天滑雪行程' },
  resortIds: ['sapporo-teine'],
  start: '2027-01-28',
  end: '2027-02-03',
  skiDays: 5,
  sport: 'snowboard',
  skiStart: '2027-01-29',
  skiEnd: '2027-02-02',
  people: 2,
  sharedRoom: true,
  base: { en: 'Sapporo, New Otani Inn', zhTW: '札幌，新大谷 Inn' },
  costPerPerson: { low: 55801, high: 75369, budget: 60000, currency: 'TWD', withFlights: true },
  version: 5,
  created: '2026-12-07',
  updated: '2026-12-08',
  checked: '2026-12-08',
  status: 'ready',
  lang: 'zh-TW',
  path: 'plans/sapporo-teine-2027-01-28/',
};
const views = [{ resort: makeResort({ id: 'sapporo-teine', name: { ja: 'テイネ', en: 'Sapporo Teine', zhTW: '札幌手稻' } }), conditions: null, status: { status: 'open' } }] as never;

describe('TravelPlans', () => {
  it('lists each plan with its dates, cost, version, dates and status, linking to its page', async () => {
    render(<TravelPlans lang="en" views={views} load={async () => [PLAN]} />);
    const card = (await screen.findByRole('heading', { level: 2, name: PLAN.title.en })).closest('li')!;
    const c = within(card as HTMLElement);
    expect(c.getByRole('link', { name: PLAN.title.en }).getAttribute('href')).toBe('./plans/sapporo-teine-2027-01-28/index.html');
    expect(c.getByRole('link', { name: /Open the plan/ }).getAttribute('href')).toBe('./plans/sapporo-teine-2027-01-28/index.html');
    expect(c.getByRole('link', { name: 'Sapporo Teine' }).getAttribute('href')).toBe('#/resort/sapporo-teine');
    expect(c.getByText('Ready to book')).toBeTruthy();
    expect(c.getByText('v5')).toBeTruthy();
    expect(c.getByText('NT$55,801–75,369')).toBeTruthy();
    expect(c.getByText('budget NT$60,000: over at the high end')).toBeTruthy();
    expect(c.getByText('Dec 7, 2026')).toBeTruthy();
    expect(c.getByText(/Written in Traditional Chinese/)).toBeTruthy();
    expect(c.getByText('Snowboard 5 days (Jan 29–Feb 2)')).toBeTruthy();
    expect(c.getByText(/2 people sharing one room/)).toBeTruthy();
  });

  it('speaks Chinese and shows the resort id until the resorts load', async () => {
    render(<TravelPlans lang="zh-TW" views={null} load={async () => [{ ...PLAN, costPerPerson: { ...PLAN.costPerPerson, high: 59000 } }]} />);
    expect(await screen.findByRole('heading', { level: 2, name: PLAN.title.zhTW })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'sapporo-teine' })).toBeTruthy();
    expect(screen.getByText('可以開始訂')).toBeTruthy();
    expect(screen.getByText('預算 NT$60,000')).toBeTruthy();
    expect(screen.getByText(/2 人同住一間/)).toBeTruthy();
  });

  it('says so when the list cannot load or is empty', async () => {
    const { unmount } = render(<TravelPlans lang="en" views={null} load={() => Promise.reject(new Error('x'))} />);
    expect((await screen.findByRole('alert')).textContent).toBe('Could not load the plans.');
    unmount();
    render(<TravelPlans lang="en" views={null} load={async () => []} />);
    expect(await screen.findByText('No plans yet.')).toBeTruthy();
  });
});
