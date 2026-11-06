"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useGame } from "@/lib/GameContext";
import { teamStrength } from "@/lib/simulation";
import { useSeriesRecap } from "@/lib/useSeriesRecap";
import PlayerCard from "@/components/PlayerCard";
import SeriesResult from "@/components/SeriesResult";
import DraftHistory from "@/components/DraftHistory";
import GameSaveIndicator from "@/components/GameSaveIndicator";
import CopyScoreBlock from "@/components/CopyScoreBlock";
import ShareButton, { lineupIds } from "@/components/ShareButton";

export default function ResultsPage() {
  const router = useRouter();
  const { draft, series, challengeWeek, dailyDate, resetGame } = useGame();

  useEffect(() => {
    if (!draft || !series) router.replace("/");
  }, [draft, series, router]);

  // Returns the template recap immediately and upgrades to an AI recap if one
  // comes back; `settled` gates the save so both agree on what was shown.
  const recap = useSeriesRecap({
    category: draft?.category ?? null,
    userRoster: draft?.userRoster ?? null,
    cpuRoster: draft?.cpuRoster ?? null,
    series,
  });

  if (!draft || !series) return null;
  const category = draft.category;

  function handlePlayAgain() {
    // Don't resetGame() here — that nulls draft/series immediately, which
    // triggers the guard useEffect to redirect to "/" before our push fires.
    // The draft page's startDraft call handles the reset itself.
    const t = Date.now();
    if (challengeWeek) router.push(`/draft?challenge=${challengeWeek}&t=${t}`);
    else if (dailyDate) router.push(`/draft?daily=${dailyDate}&t=${t}`);
    else router.push(`/draft?category=${category}&t=${t}`);
  }

  function handleHome() {
    resetGame();
    router.push("/");
  }

  const userAvg = teamStrength(draft.userRoster);
  const cpuAvg = teamStrength(draft.cpuRoster);

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-10 px-4 py-10">
      <div>
        <h1 className="text-center text-2xl font-extrabold text-white">Final Lineups</h1>
        <div className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-2">
          <div>
            <h2 className="mb-3 text-center text-sm font-semibold uppercase tracking-wide text-amber-400">
              Your Squad &mdash; Avg: {userAvg.toFixed(1)}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
              {draft.userRoster.map((entry, i) =>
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
                    size="md"
                  />
                ) : null
              )}
            </div>
          </div>
          <div>
            <h2 className="mb-3 text-center text-sm font-semibold uppercase tracking-wide text-neutral-400">
              CPU Squad &mdash; Avg: {cpuAvg.toFixed(1)}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
              {draft.cpuRoster.map((entry, i) =>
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
                    size="md"
                  />
                ) : null
              )}
            </div>
          </div>
        </div>
      </div>

      <div>
        <h2 className="mb-4 text-center text-2xl font-extrabold text-white">7-Game Series</h2>
        <SeriesResult series={series} narrative={recap.text} recapSource={recap.source} />
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <CopyScoreBlock
            series={series}
            userRoster={draft.userRoster}
            category={category}
            challengeWeek={challengeWeek}
          />
          {!challengeWeek && (
            <ShareButton
              params={{
                k: "result",
                w: series.winner === "user" ? 1 : 0,
                s: `${series.userWins}-${series.cpuWins}`,
                o: "CPU",
                c: category,
                p: lineupIds(draft.userRoster),
              }}
              text={`${series.winner === "user" ? "Won" : "Lost"} ${series.userWins}-${series.cpuWins} on Courtside GM. Beat my lineup:`}
            />
          )}
        </div>
      </div>

      <div>
        <DraftHistory history={draft.history} />
      </div>

      <GameSaveIndicator
        category={category}
        userRoster={draft.userRoster}
        cpuRoster={draft.cpuRoster}
        history={draft.history}
        series={series}
        recapText={recap.text}
        recapSource={recap.source}
        recapSettled={recap.settled}
        challengeWeek={challengeWeek}
      />

      <div className="mx-auto flex w-full max-w-xs gap-3">
        <button
          onClick={handleHome}
          className="w-1/3 rounded-xl border border-neutral-700 bg-neutral-800 py-3 font-bold text-neutral-300 transition hover:bg-neutral-700 active:scale-[0.98]"
        >
          Home
        </button>
        <button
          onClick={handlePlayAgain}
          className="w-2/3 rounded-xl bg-amber-500 py-3 font-bold text-black transition hover:bg-amber-400 active:scale-[0.98]"
        >
          {challengeWeek ? "Try Again" : "Play Again"}
        </button>
      </div>
    </main>
  );
}
