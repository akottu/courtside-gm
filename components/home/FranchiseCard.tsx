"use client";

import Icon from "@/components/Icon";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import { useAuth } from "@/lib/AuthContext";
import { franchiseMonth, franchisePlayer, franchiseScore, monthEnd, monthName } from "@/lib/franchise";
import { supabase } from "@/lib/supabase";
import type { Player } from "@/lib/types";
import { useCachedState } from "@/lib/useCachedState";

interface Scored {
  id: string;
  score: number;
}

/**
 * Franchise of the Month on the home page: the month, how many teams are in
 * it, where yours ranks, and the way in.
 */
export default function FranchiseCard() {
  const { user } = useAuth();
  // Every team's score, loaded once; where you rank is worked out from it.
  const month = franchiseMonth();
  const [cachedTable, setTable] = useCachedState<Scored[]>(`franchise:${month}`);
  const table = cachedTable ?? null;
  const daysLeft = Math.max(0, Math.ceil((monthEnd(month).getTime() - Date.now()) / 86_400_000));

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    void supabase
      .from("franchise_teams")
      .select("user_id, roster")
      .eq("month", month)
      .limit(2000)
      .then(({ data, error }) => {
        if (cancelled || error) return;
        const scored = ((data ?? []) as { user_id: string; roster: { player_id: number }[] }[])
          .map((t) => ({
            id: t.user_id,
            score: franchiseScore(
              (t.roster ?? []).map((l) => franchisePlayer(l.player_id)).filter((p): p is Player => !!p),
            ),
          }))
          .sort((a, b) => b.score - a.score);
        setTable(scored);
      });
    return () => {
      cancelled = true;
    };
  }, [month, setTable]);

  const standing = useMemo(() => {
    if (!table) return null;
    const i = user ? table.findIndex((t) => t.id === user.id) : -1;
    return { teams: table.length, rank: i >= 0 ? i + 1 : null, score: i >= 0 ? table[i].score : null };
  }, [table, user]);

  return (
    <section
      aria-labelledby="franchise-h"
      className="flex flex-col gap-3 rounded-[18px] border border-fuchsia-900/60 bg-[#140b16] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-fuchsia-300">
          Franchise of the Month · {monthName(month)}
        </p>
        <h2 id="franchise-h" className="mt-1 text-lg font-extrabold text-white">
          {standing?.rank
            ? `You're #${standing.rank} of ${standing.teams} · team score ${standing.score?.toFixed(1)}`
            : "Build a 13-man team from one live board"}
        </h2>
        <p className="mt-0.5 text-sm text-neutral-400">
          Prices fall every hour, first to claim gets him, and the top 8 play for the title in {daysLeft} day
          {daysLeft === 1 ? "" : "s"}.
        </p>
      </div>
      <Link
        href="/franchise"
        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-fuchsia-500 px-4 text-sm font-bold text-neutral-950 transition hover:bg-fuchsia-400"
      >
        {standing?.rank ? "Open the board" : "See the board"} <Icon name="arrow_forward" />
      </Link>
    </section>
  );
}
