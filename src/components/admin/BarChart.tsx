"use client";

import { useEffect, useRef, useState } from "react";

export interface BarSeries {
  name: string;
  /** A Tailwind fill class for the bars and the legend swatch. */
  fill: string;
  values: number[];
}

/**
 * Bars for one or two series over shared categories (days or hours), one
 * y-axis starting at zero. Hover or focus a column to see its numbers;
 * `selected` outlines a column and `onSelect` makes columns clickable.
 */
export default function BarChart({
  labels,
  series,
  height = 180,
  selected,
  onSelect,
  label,
  tick = (l) => l,
}: {
  labels: string[];
  series: BarSeries[];
  height?: number;
  selected?: number;
  onSelect?: (index: number) => void;
  /** What the chart shows, for screen readers. */
  label: string;
  /** How a category is written under the axis (every few are shown). */
  tick?: (label: string, index: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  // Drawn at its real width, so the text stays a readable size on a phone and on a wide screen.
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const W = width;
  const H = height;
  const padL = 34;
  const padB = 22;
  const plotW = W - padL - 4;
  const plotH = H - padB - 8;
  const col = plotW / labels.length;
  const gap = series.length > 1 ? 2 : 0;
  const barW = Math.max(2, Math.min(28, (col - 6) / series.length - gap));
  const every = Math.ceil(labels.length / Math.max(4, Math.floor(W / 70)));
  const shown = hover ?? null;

  return (
    <div className="flex flex-col gap-2">
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-4 text-xs text-neutral-300" aria-label="Legend">
          {series.map((s) => (
            <li key={s.name} className="flex items-center gap-1.5">
              <svg width="10" height="10" aria-hidden>
                <rect width="10" height="10" rx="2" className={s.fill} />
              </svg>
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <div ref={box} className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label}>
          {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => {
            const y = 8 + plotH - (v / top) * plotH;
            return (
              <g key={v}>
                <line x1={padL} x2={W - 4} y1={y} y2={y} className="stroke-neutral-800" strokeWidth={1} />
                <text x={padL - 6} y={y + 4} textAnchor="end" className="fill-neutral-500 text-2xs">
                  {v}
                </text>
              </g>
            );
          })}
          {labels.map((l, i) => {
            const x0 = padL + i * col;
            const groupW = series.length * barW + (series.length - 1) * gap;
            const on = i === selected;
            return (
              <g key={l}>
                {on && (
                  <rect x={x0 + 1} y={4} width={col - 2} height={plotH + 6} rx={6} className="fill-neutral-800/60" />
                )}
                {series.map((s, k) => {
                  const v = s.values[i] ?? 0;
                  const h = (v / top) * plotH;
                  const x = x0 + (col - groupW) / 2 + k * (barW + gap);
                  return v > 0 ? (
                    <path key={s.name} d={roundedTop(x, 8 + plotH - h, barW, h)} className={s.fill} />
                  ) : null;
                })}
                {i % every === 0 && (
                  <text x={x0 + col / 2} y={H - 6} textAnchor="middle" className="fill-neutral-500 text-2xs">
                    {tick(l, i)}
                  </text>
                )}
                {/* The hit area: the whole column, bigger than the bars. */}
                <rect
                  x={x0}
                  y={0}
                  width={col}
                  height={H - padB}
                  fill="transparent"
                  tabIndex={onSelect ? 0 : -1}
                  role={onSelect ? "button" : undefined}
                  aria-label={`${l}: ${series.map((s) => `${s.name} ${s.values[i] ?? 0}`).join(", ")}`}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  onClick={() => onSelect?.(i)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect?.(i)}
                  className={onSelect ? "cursor-pointer outline-none" : "outline-none"}
                />
              </g>
            );
          })}
        </svg>
        {shown !== null && (
          <div
            className="pointer-events-none absolute top-0 z-popover whitespace-nowrap rounded-lg border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-xs shadow-lg"
            style={{
              left: `${((padL + shown * col + col / 2) / W) * 100}%`,
              transform: shown > labels.length / 2 ? "translateX(-105%)" : "translateX(5%)",
            }}
          >
            <p className="font-semibold text-white">{labels[shown]}</p>
            {series.map((s) => (
              <p key={s.name} className="flex items-center gap-1.5 text-neutral-300">
                <svg width="8" height="8" aria-hidden>
                  <rect width="8" height="8" rx="2" className={s.fill} />
                </svg>
                {s.name} <span className="font-mono text-white">{s.values[shown] ?? 0}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** 1, 2, 5, 10, 20, 50… so there are about four gridlines. */
function niceStep(max: number): number {
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  for (const m of [1, 2, 5, 10]) if (m * mag >= raw) return m * mag;
  return 10 * mag;
}

/** A bar with 4px rounded top corners, square at the baseline. */
function roundedTop(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}
