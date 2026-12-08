import { fireEvent, render, screen, within } from '@testing-library/preact';
import { buildOutlook, computeNormals, type ForecastResponse, type HistoryResponse } from '../data/outlook';
import { WeatherOutlook, weatherLinks } from './WeatherOutlook';

const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);
const range = (from: string, to: string) => {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};
const history = (from: string, to: string, cm: number): HistoryResponse => {
  const time = range(from, to);
  return { daily: { time, snowfall_sum: time.map(() => cm), temperature_2m_max: time.map(() => 0), temperature_2m_min: time.map(() => -10) } };
};
const time = range('2026-11-23', '2026-12-21');
const forecast: ForecastResponse = {
  current: { time: '2026-12-07T14:45', temperature_2m: -2.9, apparent_temperature: -6.6, weather_code: 0, wind_speed_10m: 0, wind_direction_10m: 0, relative_humidity_2m: 64 },
  daily: {
    time, weather_code: time.map(() => 75), temperature_2m_max: time.map(() => -1), temperature_2m_min: time.map(() => -8),
    snowfall_sum: time.map(() => 2), precipitation_sum: time.map(() => 2), wind_gusts_10m_max: time.map(() => 30),
  },
};
const outlook = buildOutlook(forecast, computeNormals(history('2016-10-01', '2026-05-31', 1), 2026), history('2026-10-01', '2026-12-05', 1), '2026-12-07');
const at = { lat: 43.3403, lon: 142.3836 };

describe('WeatherOutlook', () => {
  it('compares the season and the next two weeks with normal', () => {
    render(<WeatherOutlook state={{ status: 'ready', outlook }} lang="en" at={at} />);
    const season = screen.getByText('Season snowfall so far').closest('.compare')!;
    expect(season.textContent).toBe('Season snowfall so far70 cmNormal 68 cm≈ 103% of normal');
    const next = screen.getByText('Next 14 days').closest('.compare')!;
    expect(within(next as HTMLElement).getByText('▲ 200% of normal')).toBeTruthy();
    // With this season's history, the November to March chart replaces the October 1 one.
    expect(screen.getByRole('img', { name: 'Snowfall since November 1, in cm, Nov–Mar' })).toBeTruthy();
    expect(screen.queryByRole('img', { name: /since October 1/ })).toBeNull();
    expect(screen.getByText('Calm', { exact: false })).toBeTruthy();
    expect(screen.getByText('Clear')).toBeTruthy();
  });

  it('shows the forecast as a table on request', () => {
    render(<WeatherOutlook state={{ status: 'ready', outlook }} lang="zh-TW" at={at} />);
    expect(screen.queryByRole('table')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '顯示 14 天預報表' }));
    expect(screen.getAllByRole('row')).toHaveLength(1 + 15);
    expect(screen.getAllByText('大雪').length).toBe(15);
  });

  it('falls back to the October 1 chart when there is only the normals', () => {
    const noHistory = { ...outlook, history: null };
    render(<WeatherOutlook state={{ status: 'ready', outlook: noHistory }} lang="en" at={at} />);
    expect(screen.getByRole('img', { name: 'Snowfall since October 1, against the last 10 seasons' })).toBeTruthy();
    expect(screen.queryByText('Season at a glance')).toBeNull();
  });

  it('sums up the coming days above each chart and reads out a day from the keyboard', () => {
    render(<WeatherOutlook state={{ status: 'ready', outlook }} lang="en" at={at} />);
    expect(screen.getByText('Next 14 days: about 30 cm of snow forecast, the most on Today (2 cm).')).toBeTruthy();
    expect(screen.getByText('Coming days: highs of -1° to -1°, lows down to -8°; 15 of 15 days stay below freezing all day.')).toBeTruthy();
    const chart = screen.getByRole('img', { name: 'Daily snowfall, last 14 days and next 14' });
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(screen.getByText('Dec 8: 2 cm (normal 1 cm) · Forecast')).toBeTruthy();
  });

  it('shows loading and still offers official links', () => {
    render(<WeatherOutlook state={{ status: 'loading' }} lang="en" at={at} />);
    expect(screen.getByText(/Loading the forecast/)).toBeTruthy();
    expect(screen.getAllByRole('link')).toHaveLength(weatherLinks(at).length);
  });

  it('opens the JMA maps at the resort', () => {
    const links = weatherLinks(at);
    expect(links.find((l) => l.key === 'outlook.jmaSnow')?.href).toBe('https://www.jma.go.jp/bosai/snow/#lat:43.340300/lon:142.383600/zoom:10/colordepth:normal/elements:snowd');
    expect(links.find((l) => l.key === 'outlook.jmaRadar')?.href).toBe('https://www.jma.go.jp/bosai/nowc/#lat:43.340300/lon:142.383600/zoom:10/colordepth:normal/elements:hrpns&slmcs');
  });

  it('opens Windy at the resort', () => {
    expect(weatherLinks(at).find((l) => l.key === 'outlook.windy')?.href).toBe('https://www.windy.com/?43.340,142.384,10');
  });
});
