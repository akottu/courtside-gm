"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import PlayerSilhouette from "@/components/PlayerSilhouette";
import { supabase } from "@/lib/supabase";
import { categoryName } from "@/lib/stats";
import type { GameRecord, SavedRosterSlot, SavedSeriesGame } from "@/lib/gameRecords";

export default function GamePage({ params }: { params: { id: string } }) {
  const [game, setGame] = useState<GameRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    void supabase
      .from("games")
      .select("*")
      .eq("id", params.id)
      .single()
      .then(({ data }) => {
        if (data) setGame(data as GameRecord);
        setLoading(false);
      });
  }, [params.id]);

  if (loading) {
    return (
      <>
        <SiteHeader />
        <main className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-neutral-500">Loading game...</p>
        </main>
      </>
    );
  }

  if (!game) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
          <p className="text-lg font-bold text-white">Game not found</p>
          <Link href="/" className="font-semibold text-amber-400">← Play Courtside GM</Link>
        </main>
      </>
    );
  }

  const won = game.user_won;
  const catLabel = categoryName(game.category);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-5 py-8">
        {/* Header */}
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">{catLabel}</p>
          <p className={`mt-1 text-4xl font-extrabold ${won ? "text-emerald-400" : "text-red-400"}`}>
            {won ? "Won" : "Lost"} {game.series_result}
          </p>
        </div>

        {/* Both rosters side by side */}
        <div className="grid grid-cols-2 gap-4">
          <RosterCard label="Their Squad" rating={game.user_avg_rating} roster={game.user_roster} won={won} />
          <RosterCard label="CPU Squad" rating={game.cpu_avg_rating} roster={game.cpu_roster} won={!won} />
        </div>

        {/* Series game log */}
        {game.series_log && game.series_log.length > 0 && (
          <section>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-amber-400">Series</h2>
            <div className="flex flex-col gap-1">
              {game.series_log.map((g: SavedSeriesGame) => (
                <div
                  key={g.game}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 ${
                    g.user_win ? "border-emerald-500/30 bg-emerald-500/5" : "border-red-500/30 bg-red-500/5"
                  }`}
                >
                  <span className="text-xs font-semibold text-neutral-400">Game {g.game}</span>
                  <span className="font-mono text-sm font-bold text-white">
                    {g.user_score} - {g.cpu_score}
                  </span>
                  <span className={`text-xs font-bold ${g.user_win ? "text-emerald-400" : "text-red-400"}`}>
                    {g.user_win ? "W" : "L"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* AI Recap */}
        {game.recap_text && (
          <section className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5">
            <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-amber-400">Series Recap</h2>
            <p className="text-sm leading-relaxed text-neutral-300">{game.recap_text}</p>
          </section>
        )}

        {/* CTA */}
        <div className="flex flex-col items-center gap-3 pt-2">
          <Link
            href="/play/cpu"
            className="w-full max-w-sm rounded-xl bg-amber-500 py-3 text-center text-lg font-bold text-black transition hover:bg-amber-400"
          >
            Play Courtside GM
          </Link>
        </div>
      </main>
    </>
  );
}

function RosterCard({ label, rating, roster, won }: { label: string; rating: number; roster: SavedRosterSlot[]; won: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${won ? "border-emerald-500/30 bg-emerald-500/5" : "border-neutral-800 bg-neutral-900/40"}`}>
      <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">{label}</p>
      <p className="mt-0.5 font-mono text-sm font-bold text-amber-400">{rating.toFixed(1)} avg</p>
      <div className="mt-3 flex flex-col gap-2">
        {roster.map((slot) => (
          <div key={slot.player_id} className="flex items-center gap-2">
            <PlayerSilhouette
              teams={slot.team ? [slot.team] : []}
              number={slot.number ?? 0}
              name={slot.name}
              className="h-8 w-8"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{slot.name}</p>
              <p className="text-[10px] text-neutral-500">{slot.position_assigned}</p>
            </div>
            <span className="text-xs font-bold text-amber-400">{slot.effective_rating}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
