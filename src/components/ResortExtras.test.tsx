import { fireEvent, render, screen, within } from '@testing-library/preact';
import { BusRoutes, busSummary, ContactPanel, Courses, GettingThere, LiveCams, TicketPrices } from './ResortExtras';
import type { Bus, Course, Tickets } from '../data/details';

const L = (en: string, zhTW = `${en}中`) => ({ en, zhTW });

describe('LiveCams', () => {
  it('links each camera page in a new tab', () => {
    render(<LiveCams cams={[{ label: L('Summit', '山頂'), url: 'https://x.jp/cam' }]} lang="zh-TW" />);
    const link = screen.getByRole('link', { name: /山頂/ });
    expect(link.getAttribute('href')).toBe('https://x.jp/cam');
    expect(link.getAttribute('target')).toBe('_blank');
  });
});

describe('Courses', () => {
  const courses: Course[] = [
    { name: 'D1コース', nameEn: 'D1', level: 'beginner', lengthM: 795, maxSlopeDeg: 26, avgSlopeDeg: 12, feature: L('Gentle', '平緩') },
    { name: '北壁', level: 'expert', lengthM: 2400, maxSlopeDeg: 38 },
    { name: '林間' },
  ];

  it('shows a summary and one row per course with level, length and slope', () => {
    render(<Courses courses={courses} lang="en" source="https://x.jp/courses" />);
    expect(screen.getByText('3 courses · longest 2.4 km · steepest 38°')).toBeTruthy();
    const row = screen.getByRole('row', { name: /D1/ });
    expect(within(row).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Beginner', '795 m', '26°', '12°', 'Gentle']);
    expect(within(screen.getByRole('row', { name: /林間/ })).getAllByRole('cell')[0]?.textContent).toBe('Not stated');
    expect(screen.getByRole('link', { name: 'x.jp' }).getAttribute('href')).toBe('https://x.jp/courses');
  });

  it('uses the Chinese name in zh-TW, with the original below it', () => {
    const zh: Course[] = [{ name: 'パノラマコース', nameZhTW: '全景雪道', level: 'beginner' }, { name: '林間' }];
    render(<Courses courses={zh} lang="zh-TW" />);
    const header = screen.getByRole('rowheader', { name: /全景雪道/ });
    expect(header.textContent).toBe('全景雪道パノラマコース');
    expect(within(header).getByText('パノラマコース').getAttribute('lang')).toBe('ja');
    expect(screen.getByRole('rowheader', { name: '林間' })).toBeTruthy();
  });

  it('falls back to the Japanese name and shows Chinese notes in zh-TW', () => {
    render(<Courses courses={courses} lang="zh-TW" source="https://x.jp/courses" />);
    expect(screen.getByRole('rowheader', { name: 'D1コース' })).toBeTruthy();
    expect(screen.getByText('平緩')).toBeTruthy();
    expect(screen.getByText('專家級 1')).toBeTruthy();
  });

  it('lets a course drawn on the map be picked, and picked again to clear', () => {
    const onPick = vi.fn();
    const { rerender } = render(
      <Courses courses={courses} lang="en" canPick={(c) => c.name !== '林間'} onPick={onPick} />,
    );
    expect(screen.getByText('Tap a course with a pin to see it on the map.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '林間' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'D1' }));
    expect(onPick).toHaveBeenLastCalledWith(courses[0]);
    rerender(<Courses courses={courses} lang="en" canPick={(c) => c.name !== '林間'} onPick={onPick} picked={courses[0]!} />);
    expect(screen.getByRole('button', { name: 'D1' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'D1' }));
    expect(onPick).toHaveBeenLastCalledWith(null);
  });

  it('has no pick buttons without a map', () => {
    render(<Courses courses={courses} lang="en" />);
    expect(screen.queryByText(/Tap a course/)).toBeNull();
    expect(screen.queryAllByRole('button', { name: 'D1' })).toHaveLength(0);
  });

  it('leaves out columns no course has', () => {
    render(<Courses courses={[{ name: 'A', level: 'advanced' }]} lang="en" />);
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Course', 'Level']);
    expect(screen.getByText(/OpenStreetMap/)).toBeTruthy();
  });

  it('folds long lists', () => {
    const many = Array.from({ length: 14 }, (_, i) => ({ name: `C${i}` }));
    render(<Courses courses={many} lang="en" />);
    expect(screen.getAllByRole('row')).toHaveLength(11);
    fireEvent.click(screen.getByRole('button', { name: 'Show all 14 courses' }));
    expect(screen.getAllByRole('row')).toHaveLength(15);
  });
});

describe('GettingThere', () => {
  it('shows each way to get there, a directions link and the source', () => {
    render(
      <GettingThere
        access={{ car: L('2 h from Sapporo'), airport: L('Bus from New Chitose'), source: 'https://x.jp/access' }}
        lang="en"
        at={{ lat: 43.3, lon: 142.4 }}
      />,
    );
    expect(screen.getByText('2 h from Sapporo')).toBeTruthy();
    expect(screen.getByText('From the airport')).toBeTruthy();
    expect(screen.queryByText('Train & bus')).toBeNull();
    expect(screen.getByRole('link', { name: /Directions in Google Maps/ }).getAttribute('href')).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=43.3,142.4',
    );
    expect(screen.getByRole('link', { name: 'x.jp' })).toBeTruthy();
  });

  it('still offers directions without access notes', () => {
    render(<GettingThere access={undefined} lang="en" at={{ lat: 1, lon: 2 }} />);
    expect(screen.getByRole('link', { name: /Directions/ })).toBeTruthy();
  });
});

describe('TicketPrices', () => {
  const tickets: Tickets = {
    season: '2026-27',
    rows: [
      { type: 'day', label: L('1-day pass'), adult: 6800, child: 3400 },
      { type: 'night', label: L('Night'), adult: 2500 },
    ],
    notes: L('Child = elementary'),
    source: 'https://x.jp/tickets',
  };

  it('shows a price table with only the age columns used, and the official link', () => {
    render(<TicketPrices tickets={tickets} lang="en" today="2026-12-07" />);
    expect(screen.getByText('2026–27 season prices')).toBeTruthy();
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Ticket', 'Adult', 'Child']);
    expect(within(screen.getByRole('row', { name: /Night/ })).getAllByRole('cell').map((c) => c.textContent)).toEqual(['¥2,500', '—']);
    expect(screen.getByText('Child = elementary')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Official ticket page/ }).getAttribute('href')).toBe('https://x.jp/tickets');
  });

  it('warns about last season’s prices or a missing season', () => {
    const { unmount } = render(<TicketPrices tickets={{ ...tickets, season: '2025-26' }} lang="en" today="2026-12-07" />);
    expect(screen.getByText('These are 2025–26 prices; this season’s may differ.')).toBeTruthy();
    unmount();
    const noSeason: Tickets = { rows: tickets.rows, source: tickets.source };
    render(<TicketPrices tickets={noSeason} lang="zh-TW" today="2026-12-07" />);
    expect(screen.getByText('官網未註明這是哪一季的票價。')).toBeTruthy();
  });
});

describe('BusRoutes', () => {
  const bus: Bus = {
    season: '2026-27',
    source: 'https://x.jp/access',
    routes: [
      { operator: L('Chuo Bus', '中央巴士'), from: L('New Chitose Airport', '新千歲機場'), to: L('Hirafu', '比羅夫'), minutes: 180, adult: 2600, child: 1300, reservation: true, url: 'https://bus.jp/a' },
      { operator: L('Resort', '雪場'), from: L('Kutchan Station', '俱知安站'), free: true, note: L('Hourly', '每小時一班'), url: 'https://x.jp/shuttle' },
    ],
  };

  it('shows one row per route with where to board, time and fares', () => {
    render(<BusRoutes bus={bus} lang="en" today="2026-12-07" />);
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['From', 'Operator', 'Time', 'Adult', 'Child']);
    const row = screen.getByRole('row', { name: /New Chitose Airport/ });
    expect(within(row).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Chuo Bus↗', 'about 3 h', '¥2,600', '¥1,300']);
    expect(within(row).getByText(/to Hirafu/)).toBeTruthy();
    expect(within(row).getByText('Reservation needed')).toBeTruthy();
    expect(within(row).getByRole('link', { name: /Chuo Bus/ }).getAttribute('href')).toBe('https://bus.jp/a');
    const free = screen.getByRole('row', { name: /Kutchan/ });
    expect(within(free).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Resort↗', '—', 'Free', 'Free']);
    expect(screen.getByText('2026–27 season')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Official access page/ }).getAttribute('href')).toBe('https://x.jp/access');
  });

  it('sums the routes up in a line that stays visible when folded', () => {
    expect(busSummary(bus, 'en')).toBe('2 routes · from about 3 h · free rides too');
    const paid = { ...bus, routes: [bus.routes[0]!, { ...bus.routes[0]!, minutes: 95, adult: 1800 }, { ...bus.routes[0]!, adult: 900, fareType: 'package' as const }] };
    expect(busSummary(paid, 'zh-TW')).toBe('3 條路線 · 最快 約 1 小時 35 分鐘 · 最低 ¥1,800');
    expect(busSummary({ ...bus, routes: [{ ...bus.routes[1]!, free: false }] }, 'en')).toBe('1 route');
    render(<BusRoutes bus={bus} lang="en" today="2026-12-07" />);
    expect(screen.getByText('2 routes · from about 3 h · free rides too', { selector: '.fold__facts' })).toBeTruthy();
  });

  it('marks tour-package prices', () => {
    render(<BusRoutes bus={{ ...bus, routes: [{ ...bus.routes[0]!, fareType: 'package' }] }} lang="en" today="2026-12-07" />);
    expect(screen.getByText('Tour package price')).toBeTruthy();
  });

  it('speaks Chinese in zh-TW and warns about an old season', () => {
    render(<BusRoutes bus={{ ...bus, season: '2025-26' }} lang="zh-TW" today="2026-12-07" />);
    expect(screen.getByRole('row', { name: /新千歲機場/ })).toBeTruthy();
    expect(screen.getByText('每小時一班')).toBeTruthy();
    expect(screen.getByText(/2025–26 雪季/, { selector: '.card__note' })).toBeTruthy();
  });
});

describe('ContactPanel', () => {
  it('links the phone to dial, the email to write and the form to open, with the source', () => {
    render(
      <ContactPanel
        contact={{ phone: '011-681-3191', email: 'info@teine.jp', form: 'https://sapporo-teine.com/contact/', source: 'https://sapporo-teine.com/snow/' }}
        lang="zh-TW"
      />,
    );
    expect(screen.getByRole('heading', { name: '聯絡雪場' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /電話 011-681-3191/ }).getAttribute('href')).toBe('tel:+81116813191');
    expect(screen.getByRole('link', { name: /Email info@teine.jp/ }).getAttribute('href')).toBe('mailto:info@teine.jp');
    const form = screen.getByRole('link', { name: /線上詢問表單/ });
    expect(form.getAttribute('href')).toBe('https://sapporo-teine.com/contact/');
    expect(form.getAttribute('target')).toBe('_blank');
    expect(screen.getByRole('link', { name: 'sapporo-teine.com' }).getAttribute('href')).toBe('https://sapporo-teine.com/snow/');
  });

  it('shows only what the resort gives', () => {
    render(<ContactPanel contact={{ phone: '0261-72-2236', source: 'https://x.jp/' }} lang="en" />);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.queryByText('Email')).toBeNull();
  });
});
