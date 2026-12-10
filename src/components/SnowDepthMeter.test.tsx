import { render, screen } from '@testing-library/preact';
import { THRESHOLDS } from '../data/status';
import { SnowDepthMeter } from './SnowDepthMeter';

const need = THRESHOLDS.openDepthCm;

describe('SnowDepthMeter', () => {
  it('says how much more snow is needed to open', () => {
    render(<SnowDepthMeter depthCm={12} lang="en" />);
    const meter = screen.getByRole('meter');
    expect(meter.getAttribute('aria-valuenow')).toBe('12');
    expect(meter.getAttribute('aria-valuetext')).toBe(`12 of ~${need} cm needed to open · ${need - 12} cm to go`);
    expect(document.querySelector('.meter--enough')).toBeNull();
  });

  it('marks enough snow, and keeps the bar inside its track when deep', () => {
    render(<SnowDepthMeter depthCm={need * 4} lang="en" />);
    expect(screen.getByRole('meter').getAttribute('aria-valuemax')).toBe(String(need * 4));
    expect(document.querySelector('.meter--enough')).toBeTruthy();
    expect((document.querySelector('.meter__fill') as HTMLElement).style.width).toBe('100%');
  });

  it('puts the open mark in the middle of the track', () => {
    render(<SnowDepthMeter depthCm={0} lang="en" />);
    expect((document.querySelector('.meter__mark') as HTMLElement).style.left).toBe('50%');
  });

  it('compact: just the bar, hidden from screen readers', () => {
    render(<SnowDepthMeter depthCm={10} lang="en" compact />);
    expect(screen.queryByRole('meter')).toBeNull();
    expect(document.querySelector('[aria-hidden="true"] .meter')).toBeTruthy();
  });
});
