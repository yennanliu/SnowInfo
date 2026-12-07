import { render, screen, within } from '@testing-library/preact';
import { LevelWeather } from './LevelWeather';

const base = { elevationM: 351, snowDepthCm: 40, snowfall7dCm: 12.5, forecast3dCm: 4, tempC: -3.2 };
const summit = { elevationM: 1023, snowDepthCm: 95, snowfall7dCm: 30, forecast3dCm: 9.5, tempC: -10.4 };

describe('LevelWeather', () => {
  it('sets the base and summit side by side, with their heights', () => {
    render(<LevelWeather base={base} summit={summit} lang="zh-TW" />);
    const table = screen.getByRole('table', { name: '山腳與山頂' });
    const headers = within(table).getAllByRole('columnheader').map((h) => h.textContent);
    expect(headers).toEqual(['山腳 351 m', '山頂 1,023 m']);
    const depth = within(table).getByRole('row', { name: /積雪深度/ });
    expect(within(depth).getAllByRole('cell').map((c) => c.textContent)).toEqual(['40 cm', '95 cm']);
    const temp = within(table).getByRole('row', { name: /氣溫/ });
    expect(within(temp).getAllByRole('cell').map((c) => c.textContent)).toEqual(['-3.2 °C', '-10.4 °C']);
  });

  it('leaves out a temperature the model did not give', () => {
    render(<LevelWeather base={{ ...base, tempC: Number.NaN }} summit={summit} lang="en" />);
    const temp = screen.getByRole('row', { name: /Temperature/ });
    expect(within(temp).getAllByRole('cell').map((c) => c.textContent)).toEqual(['—', '-10.4 °C']);
    expect(screen.getByText(/lowest and highest lift/)).toBeTruthy();
  });
});
