import { act, renderHook } from '@testing-library/preact';
import { cm, deg, frame, gappedLine, HEIGHT, line, PAD, ticks, useHover } from './chartKit';

describe('cm and deg', () => {
  it('keeps one decimal below 10 cm, whole numbers above', () => {
    expect([cm(0.44), cm(3.25), cm(9.96), cm(12.4), cm(140.6)]).toEqual(['0.4', '3.3', '10', '12', '141']);
  });
  it('rounds temperatures and shows a dash when there is none', () => {
    expect([deg(-4.6), deg(0.4), deg(null)]).toEqual(['-5', '0', '—']);
  });
});

describe('ticks', () => {
  it('picks round steps of 1, 2 or 5 times a power of ten, about four of them', () => {
    expect(ticks(0, 10)).toEqual([0, 5, 10]);
    expect(ticks(0, 37)).toEqual([0, 10, 20, 30]);
    expect(ticks(-12, 3)).toEqual([-10, -5, 0]);
    expect(ticks(0, 0.8)).toEqual([0, 0.2, 0.4, 0.6, 0.8]);
  });
  it('copes with a flat range', () => {
    expect(ticks(5, 5)).toEqual([5]);
  });
});

describe('frame', () => {
  it('bars: each point owns a slot, x is the middle of it', () => {
    const f = frame(PAD.left + 100 + PAD.right, 10, 0, 10);
    expect(f.inner).toBe(100);
    expect(f.step).toBe(10);
    expect(f.x(0)).toBe(PAD.left + 5);
    expect(f.indexAt(PAD.left + 25)).toBe(2);
  });
  it('lines: the first and last points sit on the edges', () => {
    const f = frame(PAD.left + 100 + PAD.right, 11, 0, 10, false);
    expect(f.x(0)).toBe(PAD.left);
    expect(f.x(10)).toBe(PAD.left + 100);
  });
  it('maps values to the plot height, top value at the top', () => {
    const f = frame(400, 5, 0, 10);
    expect(f.y(0)).toBe(HEIGHT - PAD.bottom);
    expect(f.y(10)).toBe(PAD.top);
  });
  it('clamps positions outside the plot to the first and last points', () => {
    const f = frame(400, 5, 0, 10);
    expect(f.indexAt(-50)).toBe(0);
    expect(f.indexAt(9999)).toBe(4);
  });
});

describe('line and gappedLine', () => {
  it('joins points into one path', () => {
    expect(line([[0, 1], [2.25, 3]])).toBe('M0.0,1.0L2.3,3.0');
  });
  it('lifts the pen over missing values', () => {
    const f = frame(PAD.left + 40 + PAD.right, 5, 0, 10, false);
    const d = gappedLine([1, 2, null, 4, 5], f);
    expect(d.match(/M/g)).toHaveLength(2);
    expect(d.match(/L/g)).toHaveLength(2);
    expect(gappedLine([null, null], f)).toBe('');
  });
});

describe('useHover', () => {
  const f = frame(400, 5, 0, 10);
  const key = (k: string) => ({ key: k, preventDefault: vi.fn() }) as unknown as KeyboardEvent;

  it('moves with the arrow keys from the starting point, within the chart', async () => {
    const { result } = renderHook(() => useHover(f, 5, 2));
    expect(result.current.active).toBeNull();
    await act(() => result.current.svgProps.onKeyDown(key('ArrowRight')));
    expect(result.current.active).toBe(3);
    await act(() => result.current.svgProps.onKeyDown(key('End')));
    await act(() => result.current.svgProps.onKeyDown(key('ArrowRight')));
    expect(result.current.active).toBe(4);
    await act(() => result.current.svgProps.onKeyDown(key('Home')));
    await act(() => result.current.svgProps.onKeyDown(key('ArrowLeft')));
    expect(result.current.active).toBe(0);
  });

  it('ignores other keys and clears on blur', async () => {
    const { result } = renderHook(() => useHover(f, 5, 1));
    const tab = key('Tab');
    await act(() => result.current.svgProps.onKeyDown(tab));
    expect(result.current.active).toBeNull();
    expect(tab.preventDefault).not.toHaveBeenCalled();
    await act(() => result.current.svgProps.onKeyDown(key('ArrowLeft')));
    expect(result.current.active).toBe(0);
    await act(() => result.current.svgProps.onBlur());
    expect(result.current.active).toBeNull();
  });
});
