import Link from "next/link";
import RowHeader from "@/components/ui/RowHeader";
import GmLabel from "@/components/ui/GmLabel";
import Avatar from "@/components/ui/Avatar";
import Coins from "@/components/ui/Coins";
import { MODE_WEEK_PRIZES } from "@/domain/progression/coins";
import type { ModeWeekRow } from "@/hooks/useModeOfTheWeek";

/** "W 4-2" or "L 2-4", from the player's side (series_result is winner-first). */
export function weekResult(row: Pick<ModeWeekRow, "series_result" | "user_won">): string {
  const [hi, lo] = row.series_result.split("-");
  return row.user_won ? `W ${hi}-${lo}` : `L ${lo}-${hi}`;
}

/**
 * A Mode of the Week board: each player's best day, the top `limit` plus the
 * viewer's own row if it's lower. Rows are the same height as the Daily
 * Draft's and the Weekly Challenge's, so boards side by side line up.
 */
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
  return (
    <ol className="flex flex-col gap-1.5">
      <li
        aria-hidden
        className="flex items-center gap-3 px-3 text-3xs font-bold uppercase tracking-wider text-neutral-600"
      >
        <span className="w-5 shrink-0 text-center">#</span>
        <span className="flex-1 pl-[38px]">GM</span>
        <span className="hidden w-14 shrink-0 text-center sm:inline" title="Days played this week">
          Days
        </span>
        <span className="w-14 shrink-0 text-right">Best</span>
        <span className="w-14 shrink-0 text-right">Team</span>
      </li>
      {shown.map(({ row, rank }) => (
        <Row key={row.user_id} row={row} rank={rank} isMe={row.user_id === meId} />
      ))}
      {myIndex >= limit && (
        <>
          <li className="text-center text-xs text-neutral-700">&middot; &middot; &middot;</li>
          <Row row={rows[myIndex]} rank={myIndex + 1} isMe />
        </>
      )}
    </ol>
  );
}

function Row({ row, rank, isMe }: { row: ModeWeekRow; rank: number; isMe: boolean }) {
  return (
    <li
      className={`relative flex h-[54px] items-center gap-3 overflow-hidden rounded-xl border px-3 ${
        isMe ? "border-brand-500/50 bg-brand-500/5" : "border-neutral-800 bg-neutral-900/40"
      }`}
    >
      <RowHeader style={row.avatar_url} full={isMe} />
      <span className="relative w-5 shrink-0 text-center font-mono text-xs font-bold text-neutral-500">{rank}</span>
      <Avatar name={row.display_name} url={row.avatar_url} size={26} className="relative" />
      <Link
        href={`/profile/${row.user_id}`}
        className="relative flex min-w-0 flex-1 flex-col text-left underline-offset-2 transition hover:underline"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <GmLabel name={row.display_name} style={row.avatar_url} className="text-sm font-semibold text-white" />
          {isMe && <span className="text-3xs font-bold uppercase text-brand-400">you</span>}
        </span>
        {row.gm_title && (
          <span className="truncate text-3xs font-bold uppercase tracking-wide text-neutral-500">{row.gm_title}</span>
        )}
      </Link>
      <span className="hidden w-14 shrink-0 text-center font-mono text-xs text-neutral-400 sm:inline">{row.days}</span>
      <span
        className={`w-14 shrink-0 text-right font-mono text-xs font-bold ${
          row.user_won ? "text-emerald-400" : "text-red-400"
        }`}
      >
        {weekResult(row)}
      </span>
      <span className="flex w-14 shrink-0 flex-col items-end leading-tight" title="Final power">
        <span className="font-mono text-sm font-bold text-brand-400">{row.team_rating.toFixed(1)}</span>
        {rank <= MODE_WEEK_PRIZES.length && <Coins amount={MODE_WEEK_PRIZES[rank - 1]} className="text-3xs" />}
      </span>
    </li>
  );
}
