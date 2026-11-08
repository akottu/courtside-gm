"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/lib/AuthContext";
import { fetchLeaderboard, LEADERBOARD_MIN_GAMES, type LeaderboardRow as LBRow } from "@/lib/gameRecords";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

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
        className={`flex items-center gap-3 rounded-xl border px-3 py-2 transition hover:border-amber-500/50 ${
          isMe ? "border-amber-500/50 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/40"
        }`}
      >
        <span className="w-5 shrink-0 text-center font-mono text-xs font-bold text-neutral-500">{rank}</span>
        <Avatar name={row.display_name} url={row.avatar_url} size={26} />
        <span className="flex min-w-0 flex-1 flex-col text-left">
          <span className="flex items-center gap-1.5">
            <span className="text-sm font-semibold text-white">{row.display_name}</span>
            {isMe && <span className="text-[10px] font-bold uppercase text-amber-400">you</span>}
          </span>
          {row.gm_title && (
            <span className="text-[10px] font-bold uppercase tracking-wide text-neutral-500">{row.gm_title}</span>
          )}
        </span>
        <span className="shrink-0 font-mono text-xs text-neutral-500">
          {row.wins}-{row.losses}
        </span>
        <span className={`w-12 shrink-0 text-right font-mono text-sm font-bold ${row.net_wins > 0 ? "text-amber-400" : row.net_wins === 0 ? "text-neutral-400" : "text-red-400"}`}>
          {row.net_wins > 0 ? "+" : ""}{row.net_wins}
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
    <section className="w-full">
      <h2 className="mb-1 text-sm font-bold uppercase tracking-widest text-amber-400">Leaderboard</h2>
      <p className="mb-3 text-xs text-neutral-600">
        Top 5 by net wins vs CPU &middot; minimum {LEADERBOARD_MIN_GAMES} games
      </p>

      {rows === null ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-11 animate-pulse rounded-xl bg-neutral-900/70" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-6 text-center text-xs text-neutral-500">
          Nobody has {LEADERBOARD_MIN_GAMES} games yet. Play {LEADERBOARD_MIN_GAMES} and you&rsquo;re on the board.
        </p>
      ) : (
        <LeaderboardList rows={rows} userId={user?.id ?? null} />
      )}
    </section>
  );
}
