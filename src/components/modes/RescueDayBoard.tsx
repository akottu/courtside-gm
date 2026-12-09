import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import type { RescueBoardRow } from "@/hooks/useRescueJob";

/** Today's Rescue Job board: rescues that won, best team first, then the ones that sank. */
export default function RescueDayBoard({ rows, meId }: { rows: RescueBoardRow[]; meId: string | null }) {
  return (
    <section aria-labelledby="rescue-board-h" className="flex w-full flex-col gap-2">
      <h2 id="rescue-board-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
        Today&apos;s board · wins first, then best team
      </h2>
      {rows.length === 0 ? (
        <p className="rounded-xl border border-neutral-800 px-4 py-4 text-center text-xs text-neutral-500">
          No one yet. Be the first on the board.
        </p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {rows.slice(0, 20).map((r, i) => (
            <li
              key={r.user_id}
              className={`flex min-h-11 items-center gap-3 rounded-xl border px-3 py-1.5 ${
                r.user_id === meId ? "border-violet-400/50 bg-violet-400/5" : "border-neutral-800 bg-surface"
              }`}
            >
              <span className="w-5 text-center font-mono text-xs font-bold text-neutral-500">
                {r.won ? i + 1 : "–"}
              </span>
              <Avatar name={r.display_name} url={r.avatar_url} size={24} />
              <Link href={`/profile/${r.user_id}`} className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
                {r.display_name}
              </Link>
              <span className={`font-mono text-xs font-bold ${r.won ? "text-emerald-400" : "text-red-400"}`}>
                {r.won ? "W" : "L"} {r.series_result}
              </span>
              <span className="w-10 text-right font-mono text-sm font-bold text-violet-300">
                {Number(r.team_score).toFixed(1)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
