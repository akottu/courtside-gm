"use client";

import { useEffect, useState } from "react";
import RowHeader from "@/components/ui/RowHeader";
import GmLabel from "@/components/ui/GmLabel";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import { useAuth } from "@/hooks/AuthContext";
import { fetchLeaderboard, type LeaderboardRow as LBRow } from "@/data/gameRecords";
import { isSupabaseConfigured, supabase } from "@/data/supabase";
import { RATING_HOURLY, RATING_PAY_PLACES } from "@/domain/progression/ratingPay";
import PrizeLine from "./PrizeLine";

/**
 * Public top-10 by win percentage. Reads the get_leaderboard SECURITY
 * DEFINER function, so it works for signed-out visitors too — but it is
 * decoration, not the point of the page: any failure degrades to silence
 * rather than an error state in front of the game.
 */
const LIST_CAP = 5;

function LeaderboardRow({ row, rank, isMe }: { row: LBRow; rank: number; isMe: boolean }) {
  return (
    <li>
      <Link
        href={`/profile/${row.user_id}`}
        className={`relative flex items-center gap-3 overflow-hidden rounded-xl border px-3 py-2 transition hover:border-brand-500/50 ${
          isMe ? "border-brand-500/50 bg-brand-500/5" : "border-neutral-800 bg-neutral-900/40"
        }`}
      >
        <RowHeader style={row.avatar_url} full={isMe} />
        <span className="relative w-5 shrink-0 text-center font-mono text-xs font-bold text-neutral-500">{rank}</span>
        <Avatar name={row.display_name} url={row.avatar_url} size={26} className="relative" />
        <span className="relative flex min-w-0 flex-1 flex-col text-left">
          <span className="flex min-w-0 items-center gap-1.5">
            <GmLabel name={row.display_name} style={row.avatar_url} className="text-sm font-semibold text-white" />
            {isMe && <span className="text-3xs font-bold uppercase text-brand-400">you</span>}
          </span>
          {row.gm_title && (
            <span className="text-3xs font-bold uppercase tracking-wide text-neutral-500">{row.gm_title}</span>
          )}
        </span>
        <span
          className={`shrink-0 font-mono text-sm font-bold ${row.net_wins > 0 ? "text-brand-400" : row.net_wins === 0 ? "text-neutral-400" : "text-red-400"}`}
        >
          {row.net_wins > 0 ? "+" : ""}
          {row.net_wins}
        </span>
      </Link>
    </li>
  );
}

function LeaderboardList({ rows, userId }: { rows: LBRow[]; userId: string | null }) {
  const top5 = rows.slice(0, LIST_CAP);
  const meInTop5 = userId ? top5.some((r) => r.user_id === userId) : true;
  const meRow = !meInTop5 && userId ? rows.find((r) => r.user_id === userId) : null;
  const meRank = meRow ? rows.indexOf(meRow) + 1 : -1;

  return (
    <ol className="flex flex-col gap-1.5">
      {top5.map((row, i) => (
        <LeaderboardRow key={row.user_id} row={row} rank={i + 1} isMe={userId === row.user_id} />
      ))}
      {meRow && (
        <>
          <li className="text-center text-xs text-neutral-600">&middot;&middot;&middot;</li>
          <LeaderboardRow row={meRow} rank={meRank} isMe />
        </>
      )}
    </ol>
  );
}

export default function Leaderboard() {
  const { user } = useAuth();
  const [rows, setRows] = useState<LBRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void fetchLeaderboard(supabase).then((result) => {
      if (!active) return;
      if (result.ok) setRows(result.rows);
      else setFailed(true);
    });
    return () => {
      active = false;
    };
    // Refetches after sign-in/out so a player's first qualifying game can
    // show up without a manual reload.
  }, [user]);

  if (!isSupabaseConfigured || failed) return null;

  return (
    <section
      aria-labelledby="cpu-board-h"
      className="w-full rounded-[18px] border border-neutral-800 bg-surface p-4 sm:p-[18px]"
    >
      <h2 id="cpu-board-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
        Top GMs vs CPU
      </h2>
      <p className="mt-1 text-[13px] text-neutral-400">Top 5 by net wins vs CPU</p>
      <PrizeLine
        note={`The top ${RATING_PAY_PLACES} Standard ratings earn ${RATING_HOURLY.standard[0]} to ${RATING_HOURLY.standard[RATING_PAY_PLACES - 1]} coins an hour: see Top rated on the Online page.`}
        className="mb-3 mt-1"
      />

      {rows === null ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-11 animate-pulse rounded-xl bg-neutral-900/70" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-6 text-center text-xs text-neutral-500">
          No games yet. Play one and you&rsquo;re on the board.
        </p>
      ) : (
        <LeaderboardList rows={rows} userId={user?.id ?? null} />
      )}
    </section>
  );
}
