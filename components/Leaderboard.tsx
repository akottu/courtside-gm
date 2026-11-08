"use client";

import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import GmLabel from "@/components/GmLabel";
import { useAuth } from "@/lib/AuthContext";
import { fetchLeaderboard, LEADERBOARD_MIN_GAMES, LEADERBOARD_SIZE, type LeaderboardRow } from "@/lib/gameRecords";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

/**
 * Public top-10 by win percentage. Reads the get_leaderboard SECURITY
 * DEFINER function, so it works for signed-out visitors too — but it is
 * decoration, not the point of the page: any failure degrades to silence
 * rather than an error state in front of the game.
 */
const LIST_CAP = 5;

export default function Leaderboard() {
  const { user } = useAuth();
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [showAll, setShowAll] = useState(false);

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
        Top {LEADERBOARD_SIZE} by net wins vs CPU &middot; minimum {LEADERBOARD_MIN_GAMES} games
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
        <>
          <ol className="flex flex-col gap-1.5">
            {(showAll ? rows : rows.slice(0, LIST_CAP)).map((row, i) => {
              const isMe = user?.id === row.user_id;
              return (
                <li
                  key={row.user_id}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                    isMe ? "border-amber-500/50 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/40"
                  }`}
                >
                  <span className="w-5 shrink-0 text-center font-mono text-xs font-bold text-neutral-500">{i + 1}</span>
                  <Avatar name={row.display_name} url={row.avatar_url} size={26} />
                  <span className="flex min-w-0 flex-1 items-center text-left text-sm font-semibold text-white">
                    <GmLabel name={row.display_name} style={row.avatar_url} showTitle />
                    {isMe && <span className="ml-1.5 text-[10px] font-bold uppercase text-amber-400">you</span>}
                  </span>
                  <span className="shrink-0 font-mono text-xs text-neutral-500">
                    {row.wins}-{row.losses}
                  </span>
                  <span className={`w-12 shrink-0 text-right font-mono text-sm font-bold ${row.net_wins > 0 ? "text-amber-400" : row.net_wins === 0 ? "text-neutral-400" : "text-red-400"}`}>
                    {row.net_wins > 0 ? "+" : ""}{row.net_wins}
                  </span>
                </li>
              );
            })}
          </ol>
          {rows.length > LIST_CAP && (
            <button onClick={() => setShowAll((v) => !v)} className="mt-2 text-xs font-semibold text-neutral-500 hover:text-amber-400 transition">
              {showAll ? "Show less" : `Show all ${rows.length}`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
