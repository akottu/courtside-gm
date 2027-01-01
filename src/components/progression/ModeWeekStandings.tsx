import Link from "next/link";
import { boardSlots } from "@/domain/progression/boardSlots";
import RowHeader from "@/components/ui/RowHeader";
import GmTitle from "@/components/ui/GmTitle";
import GmLabel from "@/components/ui/GmLabel";
import Avatar from "@/components/ui/Avatar";
import Coins from "@/components/ui/Coins";
import type { ModeWeekRow } from "@/hooks/useModeOfTheWeek";

/** "W 4-2" or "L 2-4", from the player's side (series_result is winner-first). */
export function weekResult(row: Pick<ModeWeekRow, "series_result" | "user_won">): string {
  const [hi, lo] = row.series_result.split("-");
  return row.user_won ? `W ${hi}-${lo}` : `L ${lo}-${hi}`;
}

/**
 * A Weekly Mode day's board: each player's best try that day, the top `limit`
 * plus the viewer's own row if it's lower, with what each paid place wins.
 * Rows are the same height as the Daily Draft's and the Weekly Challenge's, so
 * boards side by side line up.
 */
export default function ModeWeekStandings({
  rows,
  meId,
  prizes,
  limit = 5,
}: {
  rows: ModeWeekRow[];
  meId: string | null;
  /** What 1st, 2nd… are paid (none for a day that wasn't paid on its own). */
  prizes: readonly number[];
  limit?: number;
}) {
  const myIndex = meId ? rows.findIndex((r) => r.user_id === meId) : -1;
  const slots = boardSlots(rows.length, myIndex, limit);
  return (
    <ol className="flex flex-col gap-1.5">
      <li
        aria-hidden
        className="flex items-center gap-3 px-3 text-3xs font-bold uppercase tracking-wider text-neutral-600"
      >
        <span className="w-5 shrink-0 text-center">#</span>
        <span className="flex-1 pl-[38px]">GM</span>
        <span className="w-14 shrink-0 text-right">Best</span>
        <span className="w-14 shrink-0 text-right">Team</span>
      </li>
      {/* The top places, or the top three, a gap and you when you're further down: the same height either way. */}
      {slots.map((s) =>
        s === "gap" ? (
          <li
            key="gap"
            aria-hidden
            className="flex h-[54px] items-center justify-center text-base tracking-[0.4em] text-neutral-600"
          >
            &middot;&middot;&middot;
          </li>
        ) : (
          <Row key={rows[s].user_id} row={rows[s]} rank={s + 1} isMe={rows[s].user_id === meId} prize={prizes[s]} />
        ),
      )}
    </ol>
  );
}

function Row({ row, rank, isMe, prize }: { row: ModeWeekRow; rank: number; isMe: boolean; prize?: number }) {
  return (
    <li
      className={`relative flex h-[54px] items-center gap-3 overflow-hidden rounded-xl border px-3 ${
        isMe ? "border-brand-500/50 bg-brand-500/5" : "border-neutral-800 bg-neutral-900/40"
      }`}
    >
      <RowHeader style={row.avatar_url} />
      <span className="relative w-5 shrink-0 text-center font-num text-xs font-bold text-neutral-500">{rank}</span>
      <Avatar name={row.display_name} url={row.avatar_url} size={26} className="relative" />
      <Link
        href={`/profile/${row.user_id}`}
        className="relative flex min-w-0 flex-1 flex-col text-left underline-offset-2 transition hover:underline"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <GmLabel name={row.display_name} style={row.avatar_url} className="text-sm font-semibold text-white" />
          {isMe && <span className="text-3xs font-bold uppercase text-brand-400">you</span>}
        </span>
        {row.gm_title && <GmTitle title={row.gm_title} />}
      </Link>
      <span
        className={`w-14 shrink-0 text-right font-num text-xs font-bold ${
          row.user_won ? "text-emerald-400" : "text-red-400"
        }`}
      >
        {weekResult(row)}
      </span>
      <span className="flex w-14 shrink-0 flex-col items-end leading-tight" title="Final power">
        <span className="font-power text-sm font-bold text-brand-400">{row.team_rating.toFixed(1)}</span>
        {prize !== undefined && <Coins amount={prize} className="text-3xs" />}
      </span>
    </li>
  );
}
