"use client";

import { useEffect } from "react";
import DraftHighlights from "@/components/DraftHighlights";
import ModeSaveIndicator from "@/components/ModeSaveIndicator";
import PlayerCard from "@/components/PlayerCard";
import SimpleDraftHistory from "@/components/SimpleDraftHistory";
import {
  BLACKTOP_POSITIONS,
  BLACKTOP_POSITION_LABELS,
  blacktopPenalty,
  blacktopTeamStrength,
  type BlacktopSeriesResult,
} from "@/lib/blacktop";
import { chemistryBonuses } from "@/lib/chemistry";
import { serializeModeRoster } from "@/lib/modeSave";
import { pickRandomPool } from "@/lib/randomPool";
import type { Player, RosterEntry, Side } from "@/lib/types";

interface HistoryRow {
  player: Player;
  userBid: number;
  cpuBid: number;
  winner: Side;
  paid: number;
  userPassed?: boolean;
}

interface BlacktopRecapProps {
  category: string;
  userRoster: (RosterEntry | null)[];
  cpuRoster: (RosterEntry | null)[];
  history: HistoryRow[];
  series: BlacktopSeriesResult;
}

const SLOT_LABELS = BLACKTOP_POSITIONS.map((p) => BLACKTOP_POSITION_LABELS[p]);

/** Plain average rating, before penalties and chemistry. */
function baseRating(roster: (RosterEntry | null)[]): number {
  const players = roster.filter(Boolean) as RosterEntry[];
  return players.length ? players.reduce((s, e) => s + e.player.rating, 0) / players.length : 0;
}

/**
 * Blacktop results, laid out like the standard results page: final lineups
 * with penalties and chemistry, the result, draft history, highlights and the
 * same action buttons. Only the scoring differs (one game to 21).
 */
export default function BlacktopRecap({ category, userRoster, cpuRoster, history, series }: BlacktopRecapProps) {
  const game = series.games[0];
  const won = series.winner === "user";

  useEffect(() => {
    import("@/lib/sounds")
      .then((s) => (won ? s.playSeriesWin() : s.playSeriesLoss()))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const userBase = baseRating(userRoster);
  const cpuBase = baseRating(cpuRoster);
  const userFinal = blacktopTeamStrength(userRoster, category);
  const cpuFinal = blacktopTeamStrength(cpuRoster, category);
  const userChem = chemistryBonuses(userRoster, category);
  const cpuChem = chemistryBonuses(cpuRoster, category);

  const userPlayers = userRoster.filter(Boolean) as RosterEntry[];
  const wonBids = history
    .filter((h) => h.winner === "user" && !h.userPassed && h.userBid > 0)
    .map((h) => ({ player: h.player, bid: h.userBid }));

  // Full navigation: same URL with a new query must remount the draft.
  const runItBack = () => {
    window.location.href = `/blacktop?category=${category}&t=${Date.now()}`;
  };
  const newPool = () => {
    let pick = pickRandomPool();
    for (let i = 0; i < 5 && pick === category; i++) pick = pickRandomPool();
    window.location.href = `/blacktop?category=${pick}&t=${Date.now()}`;
  };

  const squad = (title: string, roster: (RosterEntry | null)[], chem: number[], base: number, final: number, mine: boolean) => (
    <div>
      <h2
        className={`mb-2 text-center text-sm font-semibold uppercase tracking-wide ${
          mine ? "text-amber-400" : "text-neutral-400"
        }`}
      >
        {title} &mdash; {base.toFixed(1)}
        {final.toFixed(1) !== base.toFixed(1) && (
          <>
            {" "}→{" "}
            <span className={final > base ? "text-emerald-400" : "text-red-400"}>{final.toFixed(1)}</span>
          </>
        )}
      </h2>
      <div className="flex flex-col gap-1.5">
        {roster.map((entry, i) =>
          entry ? (
            <PlayerCard
              key={i}
              player={entry.player}
              showRating
              yourBid={entry.userBid}
              opponentBid={entry.cpuBid}
              autoAssigned={entry.auto}
              youPassed={entry.userPassed}
              opponentPassed={entry.cpuPassed}
              slotIndex={i}
              positionLabel={BLACKTOP_POSITIONS[i]}
              penalty={blacktopPenalty(entry.player.positions, i)}
              chemistryBonus={chem[i] || undefined}
              size="row"
            />
          ) : null
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="text-center text-2xl font-extrabold text-white">Final Lineups</h1>
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {squad("Your Squad", userRoster, userChem, userBase, userFinal, true)}
          {squad("CPU Squad", cpuRoster, cpuChem, cpuBase, cpuFinal, false)}
        </div>
      </div>

      <div>
        <h2 className="mb-4 text-center text-2xl font-extrabold text-white">Game to 21</h2>
        <div className="flex flex-col gap-6">
          <div
            className={`animate-slide-in flex items-center justify-between rounded-xl border px-4 py-3 ${
              game.userWin ? "border-amber-500/40 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/40"
            }`}
          >
            <span className="text-sm font-medium text-neutral-400">Final</span>
            <span className="font-mono text-sm text-white">
              Your Squad <strong className="text-base">{game.userScore}</strong> — CPU Squad{" "}
              <strong className="text-base">{game.cpuScore}</strong>
            </span>
            <span className={`text-lg font-bold ${game.userWin ? "text-emerald-400" : "text-red-500"}`}>
              {game.userWin ? "✓" : "✗"}
            </span>
          </div>
          <div
            className={`animate-pop rounded-2xl border-2 p-6 text-center ${
              won ? "border-amber-400 bg-amber-500/10" : "border-neutral-700 bg-neutral-900"
            }`}
          >
            <p className="text-sm uppercase tracking-widest text-neutral-400">Final Result</p>
            <p className={`mt-1 text-3xl font-extrabold ${won ? "text-amber-400" : "text-neutral-300"}`}>
              {won ? `YOU WIN ${game.userScore}-${game.cpuScore}!` : `YOU LOSE ${game.userScore}-${game.cpuScore}`}
            </p>
          </div>
        </div>
      </div>

      <SimpleDraftHistory history={history} />

      <ModeSaveIndicator
        params={{
          mode: "blacktop",
          category,
          userRoster: serializeModeRoster(userRoster, SLOT_LABELS),
          cpuRoster: serializeModeRoster(cpuRoster, SLOT_LABELS),
          userAvgRating: userFinal,
          cpuAvgRating: cpuFinal,
          seriesResult: "1-0",
          userWon: won,
        }}
      />

      <DraftHighlights roster={userPlayers} wonBids={wonBids} />

      <div className="mx-auto flex w-full max-w-sm flex-col gap-2">
        <div className="flex gap-2">
          <button
            onClick={runItBack}
            className="flex-1 rounded-xl bg-amber-500 py-3 font-bold text-black transition hover:bg-amber-400 active:scale-[0.98]"
          >
            Run it back
          </button>
          <button
            onClick={newPool}
            className="flex-1 rounded-xl border border-amber-500/50 bg-amber-500/10 py-3 font-bold text-amber-300 transition hover:bg-amber-500/20 active:scale-[0.98]"
          >
            New pool
          </button>
        </div>
        <button
          onClick={() => {
            window.location.href = "/";
          }}
          className="w-full rounded-xl border border-neutral-700 bg-neutral-800 py-2.5 text-sm font-bold text-neutral-400 transition hover:bg-neutral-700 active:scale-[0.98]"
        >
          Home
        </button>
      </div>
    </div>
  );
}
