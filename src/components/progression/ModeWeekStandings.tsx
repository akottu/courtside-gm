import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import Coins from "@/components/ui/Coins";
import { MODE_WEEK_PRIZES } from "@/domain/progression/coins";
import type { ModeWeekRow } from "@/hooks/useModeOfTheWeek";

/** "W 4-2" or "L 2-4", from the player's side (series_result is winner-first). */
export function weekResult(row: Pick<ModeWeekRow, "series_result" | "user_won">): string {
  const [hi, lo] = row.series_result.split("-");
  return row.user_won ? `W ${hi}-${lo}` : `L ${lo}-${hi}`;
}

/** A Mode of the Week board: the top `limit`, plus the viewer's own row if it's lower. */
export default function ModeWeekStandings({
  rows,
  meId,
  limit = 5,
}: {
  rows: ModeWeekRow[];
  meId: string | null;
  limit?: number;
}) {
  const myIndex = meId ? rows.findIndex((r) => r.user_id === meId) : -1;
  const shown = rows.slice(0, limit).map((r, i) => ({ row: r, rank: i + 1 }));
  if (myIndex >= limit) shown.push({ row: rows[myIndex], rank: myIndex + 1 });
  return (
    <ol className="flex flex-col gap-1.5">
      {shown.map(({ row, rank }) => {
        const isMe = row.user_id === meId;
        return (
          <li
            key={row.user_id}
            className={`flex min-h-[50px] items-center gap-3 rounded-xl border px-3 py-2 ${
              isMe ? "border-violet-400/50 bg-violet-400/5" : "border-neutral-800 bg-neutral-900/40"
            }`}
          >
            <span className="w-5 shrink-0 text-center font-mono text-xs font-bold text-neutral-500">{rank}</span>
            <Avatar name={row.display_name} url={row.avatar_url} size={26} />
            <Link
              href={`/profile/${row.user_id}`}
              className="min-w-0 flex-1 truncate text-sm font-semibold text-white underline-offset-2 hover:underline"
            >
              {row.display_name}
              {isMe && <span className="ml-1.5 text-3xs font-bold uppercase text-violet-300">you</span>}
            </Link>
            <span
              className={`w-12 shrink-0 text-right font-mono text-xs font-bold ${
                row.user_won ? "text-emerald-400" : "text-red-400"
              }`}
            >
              {weekResult(row)}
            </span>
            <span className="flex w-14 shrink-0 flex-col items-end leading-tight" title="Final team rating">
              <span className="font-mono text-sm font-bold text-brand-400">{row.team_rating.toFixed(1)}</span>
              {rank <= MODE_WEEK_PRIZES.length && <Coins amount={MODE_WEEK_PRIZES[rank - 1]} className="text-3xs" />}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
