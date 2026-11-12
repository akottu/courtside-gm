"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import PlayerSilhouette from "@/components/PlayerSilhouette";
import RecapBadge from "@/components/RecapBadge";
import { supabase } from "@/lib/supabase";
import { categoryName } from "@/lib/stats";
import type { GameRecord, SavedRosterSlot, SavedSeriesGame, SavedDraftRound } from "@/lib/gameRecords";

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function GamePage({ params }: { params: { id: string } }) {
  const [game, setGame] = useState<GameRecord | null>(null);
  const [playerName, setPlayerName] = useState("GM");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    void supabase
      .from("games")
      .select("*, profiles!inner(display_name)")
      .eq("id", params.id)
      .single()
      .then(({ data }) => {
        if (data) {
          const profile = (data as Record<string, unknown>).profiles as { display_name: string } | null;
          setPlayerName(profile?.display_name ?? "GM");
          setGame(data as unknown as GameRecord);
        }
        setLoading(false);
      });
  }, [params.id]);

  if (loading) {
    return (
      <>
        <SiteHeader />
        <main className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-neutral-500">Loading game&hellip;</p>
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
          <Link href="/" className="font-semibold text-amber-400">&larr; Back home</Link>
        </main>
      </>
    );
  }

  const won = game.user_won;
  const isPvp = game.mode !== "cpu" && Boolean(game.opponent_name);
  const opponentLabel = isPvp ? (game.opponent_name ?? "Opponent") : "CPU";
  const [hi, lo] = game.series_result.split("-").map(Number);
  const playerWins = won ? hi : lo;
  const opponentWins = won ? lo : hi;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-5 py-8">
        {/* Header */}
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-neutral-500">
            {categoryName(game.category)} {isPvp ? "· PvP" : "· vs CPU"}
          </p>
          <div className={`mt-3 inline-flex items-center gap-3 rounded-2xl border px-6 py-3 ${
            won ? "border-emerald-500/30 bg-emerald-500/5" : "border-red-500/30 bg-red-500/5"
          }`}>
            <Link href={`/profile/${game.user_id}`} className="text-lg font-extrabold text-white hover:text-amber-300 transition">
              {playerName}
            </Link>
            <span className={`text-2xl font-extrabold ${won ? "text-emerald-400" : "text-red-400"}`}>
              {playerWins}-{opponentWins}
            </span>
            <span className="text-lg font-extrabold text-neutral-400">{opponentLabel}</span>
          </div>
          <p className="mt-2 text-[11px] text-neutral-600">{formatDate(game.played_at)}</p>
        </div>

        {/* Both rosters */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <RosterCard label={playerName} rating={game.user_avg_rating} finalRating={game.user_final_rating} roster={game.user_roster} accent="text-amber-400" />
          <RosterCard label={opponentLabel} rating={game.cpu_avg_rating} finalRating={game.cpu_final_rating} roster={game.cpu_roster} accent="text-neutral-400" />
        </div>

        {/* Series log */}
        {game.series_log && game.series_log.length > 0 && (
          <section>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-neutral-400">Series</h2>
            <div className="flex flex-col gap-1">
              {game.series_log.map((g: SavedSeriesGame) => (
                <div
                  key={g.game}
                  className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs ${
                    g.user_win ? "border-amber-500/30 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/50"
                  }`}
                >
                  <span className="text-neutral-500">Game {g.game}</span>
                  <span className="font-mono text-neutral-200">
                    {playerName} {g.user_score} &mdash; {opponentLabel} {g.cpu_score}
                  </span>
                  <span className={g.user_win ? "text-emerald-400" : "text-red-500"}>{g.user_win ? "✓" : "✗"}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Draft history */}
        <DraftLog history={game.draft_history ?? []} opponentLabel={opponentLabel} />

        {/* Recap */}
        {game.recap_text && (
          <section className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5">
            <div className="mb-2 flex items-center gap-2">
              <h2 className="text-xs font-bold uppercase tracking-widest text-neutral-400">Recap</h2>
              <RecapBadge source={game.recap_source} />
            </div>
            <p className="text-sm leading-relaxed text-neutral-300">{game.recap_text}</p>
          </section>
        )}

        <Link href="/" className="mx-auto text-sm font-semibold text-neutral-500 hover:text-amber-400">
          &larr; Home
        </Link>
      </main>
    </>
  );
}

function RosterCard({ label, rating, finalRating, roster, accent }: { label: string; rating: number; finalRating?: number | null; roster: SavedRosterSlot[]; accent: string }) {
  const base = Number(rating);
  const final = finalRating != null ? Number(finalRating) : null;
  const chemBonus = final != null ? +(final - base).toFixed(1) : null;

  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-4">
      <p className={`text-[11px] font-bold uppercase tracking-widest ${accent}`}>{label}</p>
      <p className="mt-0.5 font-mono text-sm font-bold text-amber-400">
        {base.toFixed(1)}
        {chemBonus != null && chemBonus !== 0 && (
          <span className="text-emerald-400"> → {final!.toFixed(1)}</span>
        )}
        <span className="ml-1 text-xs font-normal text-neutral-500">avg</span>
        {chemBonus != null && chemBonus > 0 && (
          <span className="ml-1.5 text-[10px] font-semibold text-emerald-400/70">+{chemBonus} chem</span>
        )}
      </p>
      <div className="mt-3 flex flex-col gap-1.5">
        {roster.map((slot, i) => {
          const penalty = slot.rating - slot.effective_rating;
          return (
            <div key={`${slot.player_id}-${i}`} className="flex items-center gap-2">
              <PlayerSilhouette
                teams={slot.team ? [slot.team] : []}
                number={slot.number ?? 0}
                name={slot.name}
                className="h-8 w-8"
              />
              <span className="w-6 text-center text-[10px] font-bold text-neutral-500">{slot.position_assigned}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{slot.name}</p>
              </div>
              <span className="font-mono text-[11px] text-neutral-500">${slot.bid_amount}</span>
              <span className="font-mono text-xs font-bold text-amber-400">
                {slot.effective_rating}
                {penalty > 0 && <span className="text-red-400 font-normal"> (-{penalty})</span>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DraftLog({ history, opponentLabel }: { history: SavedDraftRound[]; opponentLabel: string }) {
  const [open, setOpen] = useState(false);
  if (!history || history.length === 0) return null;

  return (
    <section>
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-left">
        <h2 className="text-xs font-bold uppercase tracking-widest text-neutral-400">Draft History</h2>
        <span className="text-[10px] text-neutral-600">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-1">
          {history.map((h) => (
            <div
              key={h.round}
              className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs ${
                h.winner === "user" ? "border-amber-500/30 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/50"
              }`}
            >
              <span className="min-w-0 flex-1 truncate font-semibold text-white">{h.player_name}</span>
              <span className="shrink-0 font-mono text-neutral-400">
                {h.user_passed ? "pass" : `$${h.user_bid}`} vs {h.cpu_passed ? "pass" : `$${h.cpu_bid}`}
              </span>
              <span className={`ml-2 shrink-0 text-[10px] font-bold ${
                h.winner === "user" ? "text-amber-400" : h.winner === "cpu" ? "text-neutral-500" : "text-neutral-600"
              }`}>
                {h.winner === "user" ? "WON" : h.winner === "cpu" ? opponentLabel.toUpperCase() : "SKIP"}
                {h.coin_flip && " 🪙"}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
