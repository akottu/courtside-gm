/**
 * A small line of a rating over the draft, green if it ended at or above
 * where it started and red if below. `path` is one point per round.
 */
export default function Sparkline({
  path,
  width = 96,
  height = 24,
  className = "",
}: {
  path: number[];
  width?: number;
  height?: number;
  className?: string;
}) {
  const points = path.length >= 2 ? path : [path[0] ?? 0, path[0] ?? 0];
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const span = Math.max(1, hi - lo);
  const pad = 2;
  const xy = points
    .map((r, i) => `${(i / (points.length - 1)) * width},${height - pad - ((r - lo) / span) * (height - 2 * pad)}`)
    .join(" ");
  const end = points[points.length - 1];
  const start = points[0];
  const color = end > start ? "text-emerald-400" : end < start ? "text-red-400" : "text-neutral-600";
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden
      className={`${color} ${className}`}
      preserveAspectRatio="none"
    >
      <polyline
        points={xy}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
