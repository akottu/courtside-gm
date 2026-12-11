import type { ReactNode } from "react";

/** Over a best team's court: which team it is, where it came from, its rating, how it did, and a link to it. */
export default function LineupHeader({
  emoji,
  label,
  sub,
  rating,
  result,
  link,
}: {
  emoji: string;
  label: string;
  sub: string;
  rating: number | null;
  /** "Won 4–2" / "Lost 3–4" (null: no series, as in Franchise). */
  result: { text: string; won: boolean } | null;
  link: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5">
      <div className="min-w-0">
        <p className="text-base font-bold text-white">
          <span aria-hidden>{emoji}</span> {label}
        </p>
        <p className="text-xs text-neutral-400">{sub}</p>
      </div>
      <div className="flex items-baseline gap-3">
        {rating !== null && <span className="font-mono text-2xl font-extrabold text-white">{rating.toFixed(1)}</span>}
        {result && (
          <span className={`text-xs font-semibold ${result.won ? "text-emerald-400" : "text-red-400"}`}>
            {result.text}
          </span>
        )}
        {link}
      </div>
    </div>
  );
}
