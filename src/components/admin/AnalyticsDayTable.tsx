import type { AnalyticsDay } from "@/domain/site/analyticsReport";

export interface DayColumn {
  label: string;
  /** What the column counts (shown on hover). */
  title: string;
  value: (d: AnalyticsDay) => number | string | null;
}

/** Every day in the range, newest first, with the columns given; tap a row to see its hours. */
export default function AnalyticsDayTable({
  days,
  columns,
  selected,
  onSelect,
}: {
  days: AnalyticsDay[];
  columns: DayColumn[];
  selected: string;
  onSelect: (day: string) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-right text-sm">
        <thead>
          <tr className="text-2xs uppercase tracking-[0.1em] text-neutral-500">
            <th className="py-2 pr-3 text-left font-bold">Day (ET)</th>
            {columns.map((c) => (
              <th key={c.label} title={c.title} className="px-2 py-2 font-bold">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...days].reverse().map((d) => (
            <tr
              key={d.day}
              onClick={() => onSelect(d.day)}
              className={`cursor-pointer border-t border-neutral-900 font-mono hover:bg-neutral-900 ${d.day === selected ? "bg-neutral-900 text-white" : "text-neutral-300"}`}
            >
              <td className="whitespace-nowrap py-2 pr-3 text-left font-sans">
                <button type="button" onClick={() => onSelect(d.day)} className="font-semibold">
                  {dayLabel(d.day)}
                </button>
              </td>
              {columns.map((c) => {
                const v = c.value(d);
                return (
                  <td key={c.label} className="px-2 py-2">
                    {v === null ? "–" : v === 0 ? <span className="text-neutral-700">0</span> : v}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** "Mon Nov 30". */
export function dayLabel(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
