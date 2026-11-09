"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";

interface TournamentEntry {
  user_id: string;
  display_name: string;
  team_rating: number;
}

interface BracketMatch {
  round: number;
  match: number;
  player1: { user_id: string; name: string } | null;
  player2: { user_id: string; name: string } | null;
  winner_id: string | null;
  series_result: string | null;
}

interface Tournament {
  id: string;
  date: string;
  pool_id: string;
  pool_name: string;
  status: "open" | "full" | "resolved";
  entries: TournamentEntry[];
  bracket: BracketMatch[] | null;
  winner_id: string | null;
  winner_name: string | null;
}

export default function DailyTournament() {
  const { user } = useAuth();
  const [today, setToday] = useState<Tournament | null>(null);
  const [yesterday, setYesterday] = useState<Tournament | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/tournament");
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!cancelled) {
          setToday(data.today);
          setYesterday(data.yesterday);
        }
      } catch {
        // silently fail
      }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  if (loading) return null;

  const alreadyEntered = today?.entries?.some((e) => e.user_id === user?.id);

  return (
    <div className="w-full space-y-3">
      {/* Today's Tournament */}
      {today && (
        <div className="rounded-xl border border-purple-500/30 bg-purple-500/5 px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-purple-400/60">Daily Tournament</p>
              <p className="mt-1 text-sm font-bold text-white">{today.pool_name}</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-lg font-extrabold text-purple-400">
                {today.entries?.length ?? 0}/8
              </p>
              <p className="text-[10px] text-neutral-500">
                {today.status === "resolved" ? "Complete" : today.status === "full" ? "Full" : "Open"}
              </p>
            </div>
          </div>

          {today.status === "open" && !alreadyEntered && (
            <Link
              href={`/draft?category=${today.pool_id}&tournament=true`}
              className="mt-3 block w-full rounded-lg bg-purple-500 py-2.5 text-center text-sm font-bold text-white transition hover:bg-purple-400"
            >
              Enter Tournament
            </Link>
          )}

          {alreadyEntered && today.status !== "resolved" && (
            <p className="mt-2 text-center text-xs font-semibold text-purple-300">
              You&rsquo;re in! Waiting for more players...
            </p>
          )}

          {today.status === "resolved" && today.winner_name && (
            <div className="mt-2 text-center">
              <p className="text-xs text-neutral-500">Winner</p>
              <p className="text-sm font-bold text-amber-400">🏆 {today.winner_name}</p>
            </div>
          )}

          {/* Entry list */}
          {(today.entries?.length ?? 0) > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {today.entries.map((e) => (
                <span
                  key={e.user_id}
                  className="rounded-full bg-purple-500/10 px-2 py-0.5 text-[10px] font-semibold text-purple-300"
                >
                  {e.display_name}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Yesterday's Results */}
      {yesterday?.status === "resolved" && yesterday.bracket && (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
          <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
            Yesterday&rsquo;s Tournament · {yesterday.pool_name}
          </p>
          {yesterday.winner_name && (
            <p className="mt-1 text-sm font-bold text-amber-400">
              🏆 {yesterday.winner_name}
            </p>
          )}
          <div className="mt-2 space-y-1">
            {yesterday.bracket.filter((m) => m.round === 3).map((m) => (
              <p key={`f-${m.match}`} className="text-[11px] text-neutral-400">
                Final: {m.player1?.name} vs {m.player2?.name} — {m.series_result}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
