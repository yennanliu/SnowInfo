/** Pieces the weather charts share: sizing, axes, legend and the hover/tap readout. */
import { useEffect, useRef, useState } from 'preact/hooks';

/** 0.4, 3.2, 12, 140: one decimal below 10. */
export const cm = (n: number) => (n < 10 ? String(Math.round(n * 10) / 10) : String(Math.round(n)));
export const deg = (n: number | null) => (n === null ? '—' : String(Math.round(n)));

/** Chart width follows its box; a fixed default where there is no layout (tests, old browsers). */
export function useWidth(fallback = 640) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => e && e.contentRect.width > 0 && setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export const PAD = { top: 14, right: 8, bottom: 22, left: 34 };
export const HEIGHT = 190;

/** Round tick steps for an axis from lo to hi, about four of them. */
export function ticks(lo: number, hi: number): number[] {
  const raw = (hi - lo) / 4 || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

export interface Frame {
  width: number;
  /** Plot width between the paddings. */
  inner: number;
  /** Horizontal distance from one point to the next. */
  step: number;
  x: (i: number) => number;
  y: (v: number) => number;
  yTicks: number[];
  /** The point under an x position in the svg. */
  indexAt: (px: number) => number;
}

/**
 * @param band true for bars (each point owns a slot), false for lines (points on the edges)
 * @param right extra right padding, for labels at the ends of lines
 */
export function frame(width: number, n: number, lo: number, hi: number, band = true, right = PAD.right): Frame {
  const yt = ticks(lo, hi);
  const top = Math.max(hi, yt.at(-1) ?? hi);
  const bottom = Math.min(lo, yt[0] ?? lo);
  const inner = width - PAD.left - right;
  const step = band ? inner / n : inner / Math.max(1, n - 1);
  const clamp = (i: number) => Math.max(0, Math.min(n - 1, i));
  return {
    width, inner, step,
    x: (i) => PAD.left + (band ? step * (i + 0.5) : step * i),
    y: (v) => PAD.top + (1 - (v - bottom) / (top - bottom || 1)) * (HEIGHT - PAD.top - PAD.bottom),
    yTicks: yt,
    indexAt: (px) => clamp(band ? Math.floor((px - PAD.left) / step) : Math.round((px - PAD.left) / step)),
  };
}

export function Grid({ f, unit }: { f: Frame; unit: string }) {
  return (
    <g class="chart__grid" aria-hidden="true">
      {f.yTicks.map((v) => (
        <g key={v}>
          <line x1={PAD.left} x2={PAD.left + f.inner} y1={f.y(v)} y2={f.y(v)} class={v === 0 ? 'chart__zero' : undefined} />
          <text x={PAD.left - 6} y={f.y(v)} dy="0.32em" text-anchor="end">{`${v}${unit}`}</text>
        </g>
      ))}
    </g>
  );
}

export const line = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');

/** One path through the points that have values, broken where values are missing. */
export function gappedLine(vals: (number | null)[], f: Frame, offset = 0): string {
  let d = '';
  let pen = false;
  vals.forEach((v, i) => {
    if (v === null) {
      pen = false;
      return;
    }
    d += `${pen ? 'L' : 'M'}${f.x(i + offset).toFixed(1)},${f.y(v).toFixed(1)}`;
    pen = true;
  });
  return d;
}

export interface LegendItem {
  label: string;
  swatch: string;
}

export function Legend({ items }: { items: LegendItem[] }) {
  return (
    <ul class="chart__legend">
      {items.map((it) => (
        <li key={it.label}><span class={`swatch swatch--${it.swatch}`} aria-hidden="true" />{it.label}</li>
      ))}
    </ul>
  );
}

/**
 * Which point the pointer, a tap or the arrow keys are on. The chart shows a
 * guide there and the readout says the values, so it works on touch screens
 * and from the keyboard, not only with a mouse hover.
 */
export function useHover(f: Frame, n: number, initial: number | null = null) {
  const [active, setActive] = useState<number | null>(null);
  const at = (e: PointerEvent) => {
    const box = (e.currentTarget as Element).getBoundingClientRect();
    setActive(f.indexAt(e.clientX - box.left));
  };
  const svgProps = {
    tabIndex: 0,
    onPointerMove: at,
    onPointerDown: at,
    onPointerLeave: () => setActive(null),
    onBlur: () => setActive(null),
    onKeyDown: (e: KeyboardEvent) => {
      const from = active ?? initial ?? 0;
      const to = e.key === 'ArrowLeft' ? from - 1 : e.key === 'ArrowRight' ? from + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null;
      if (to === null) return;
      e.preventDefault();
      setActive(Math.max(0, Math.min(n - 1, to)));
    },
  };
  return { active, svgProps };
}

/** A vertical guide line at the active point. */
export function Guide({ f, i }: { f: Frame; i: number | null }) {
  if (i === null) return null;
  return <line class="chart__guide" x1={f.x(i)} x2={f.x(i)} y1={PAD.top} y2={HEIGHT - PAD.bottom} aria-hidden="true" />;
}

/** The line under a chart that reads out the active point, or a hint while there is none. */
export function Readout({ text, hint }: { text: string | null; hint: string }) {
  return (
    <p class={`chart__readout${text ? '' : ' chart__readout--hint'}`} aria-live="polite">
      {text ?? hint}
    </p>
  );
}
