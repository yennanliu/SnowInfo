import { render, screen } from '@testing-library/preact';
import { Attribution } from './Attribution';

describe('Attribution', () => {
  it('credits Open-Meteo under CC BY 4.0 and states the data is derived', () => {
    render(<Attribution lang="en" />);
    expect(screen.getByRole('link', { name: 'Open-Meteo.com' }).getAttribute('href')).toBe('https://open-meteo.com/');
    expect(screen.getByRole('link', { name: 'CC BY 4.0' }).getAttribute('href')).toMatch(/creativecommons\.org\/licenses\/by\/4\.0/);
    expect(screen.getByText(/estimated from that data/)).toBeTruthy();
  });

  it('uses Chinese punctuation in zh-TW', () => {
    const { container } = render(<Attribution lang="zh-TW" />);
    expect(container.textContent).toContain('CC BY 4.0)。');
    expect(container.textContent).toContain('SnowJapan、NAVITIME Japan Travel。');
  });

  it('credits the GSI base maps with a link, and the VMAP0 shoreline data they use', () => {
    render(<Attribution lang="en" />);
    expect(screen.getByRole('link', { name: '地理院タイル' }).getAttribute('href')).toBe('https://maps.gsi.go.jp/development/ichiran.html');
    expect(screen.getByText(/Shoreline data is derived from: United States\. National Imagery and Mapping Agency/)).toBeTruthy();
  });
});
