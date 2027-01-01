"use client";

import Link from "next/link";
import RowHeader from "@/components/ui/RowHeader";
import GmTitle from "@/components/ui/GmTitle";
import GmLabel from "@/components/ui/GmLabel";
import Avatar from "@/components/ui/Avatar";
import Coins from "@/components/ui/Coins";
import { CHALLENGE_PRIZES as CHALLENGE_REWARDS } from "@/domain/progression/coins";
import type { ChallengeStandingRow } from "@/data/gameRecords";
import { boardSlots } from "@/domain/progression/boardSlots";

function formatResult(row: ChallengeStandingRow): string {
  // series_result is winner-first; show it from this player's side.
  const [hi, lo] = row.series_result.split("-");
  return row.user_won ? `W ${hi}-${lo}` : `L ${lo}-${hi}`;
}

interface ChallengeStandingsProps {
  rows: ChallengeStandingRow[];
  meId: string | null;
  /** Rows tall: the top this many, or the top ones less two, a gap and the viewer's own row if it falls below. */
  limit?: number;
}

export default function ChallengeStandings({ rows, meId, limit = 10 }: ChallengeStandingsProps) {
  const myIndex = meId ? rows.findIndex((r) => r.user_id === meId) : -1;
  const slots = boardSlots(rows.length, myIndex, limit);

  const renderRow = (row: ChallengeStandingRow, rank: number) => {
    const isMe = row.user_id === meId;
    return (
      <li
        key={row.user_id}
        className={`relative flex h-[54px] items-center gap-3 overflow-hidden rounded-xl border px-3 ${
          isMe ? "border-brand-500/50 bg-brand-500/5" : "border-neutral-800 bg-neutral-900/40"
        }`}
      >
        <RowHeader style={row.avatar_url} />
        <span className="relative w-5 shrink-0 text-center font-num text-xs font-bold text-neutral-500">{rank}</span>
        <Avatar name={row.display_name} url={row.avatar_url} size={26} className="relative" />
        <Link
          href={`/profile/${row.user_id}`}
          className="relative flex min-w-0 flex-1 cursor-pointer flex-col text-left underline-offset-2 transition hover:underline"
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <GmLabel name={row.display_name} style={row.avatar_url} className="text-sm font-semibold text-white" />
            {isMe && <span className="text-3xs font-bold uppercase text-brand-400">you</span>}
          </span>
          {row.gm_title && <GmTitle title={row.gm_title} />}
        </Link>
        <span className="hidden w-14 shrink-0 text-center font-num text-xs text-neutral-400 sm:inline">
          {row.tries_to_best}
        </span>
        <span
          className={`w-14 shrink-0 text-right font-num text-xs font-bold ${
            row.user_won ? "text-emerald-400" : "text-red-400"
          }`}
        >
          {formatResult(row)}
        </span>
        <span
          className="flex w-14 shrink-0 flex-col items-end leading-tight"
          title="Your power vs the CPU team you faced"
        >
          <span className="font-power text-sm font-bold text-brand-400">{Number(row.team_rating).toFixed(1)}</span>
          {rank <= CHALLENGE_REWARDS.length ? (
            <Coins amount={CHALLENGE_REWARDS[rank - 1]} className="text-3xs" />
          ) : row.cpu_rating != null ? (
            <span className="font-power text-3xs text-neutral-500">vs {Number(row.cpu_rating).toFixed(1)}</span>
          ) : null}
        </span>
      </li>
    );
  };

  return (
    <ol className="flex flex-col gap-1.5">
      <li
        aria-hidden
        className="flex items-center gap-3 px-3 text-3xs font-bold uppercase tracking-wider text-neutral-600"
      >
        <span className="w-5 shrink-0 text-center">#</span>
        <span className="flex-1 pl-[38px]">GM</span>
        <span
          className="hidden w-14 shrink-0 whitespace-nowrap text-center sm:inline"
          title="The try their best result came on"
        >
          Best try
        </span>
        <span className="w-14 shrink-0 text-right">Result</span>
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
          renderRow(rows[s], s + 1)
        ),
      )}
    </ol>
  );
}
