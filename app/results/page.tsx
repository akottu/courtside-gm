"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useGame } from "@/lib/GameContext";
import { useAuth } from "@/lib/AuthContext";
import { teamStrength } from "@/lib/simulation";
import { chemistryBoost, chemistryBonuses } from "@/lib/chemistry";
import { useSeriesRecap } from "@/lib/useSeriesRecap";
import { createChallenge, completeChallenge } from "@/lib/challenges";
import PlayerCard from "@/components/PlayerCard";
import SeriesResult from "@/components/SeriesResult";
import DraftHistory from "@/components/DraftHistory";
import GameSaveIndicator from "@/components/GameSaveIndicator";
import CopyScoreBlock from "@/components/CopyScoreBlock";
import ShareButton, { lineupIds } from "@/components/ShareButton";

function SignInNudge() {
  const { signInWithGoogle } = useAuth();
  return (
    <div className="mx-auto w-full max-w-sm rounded-xl border border-amber-500/30 bg-amber-500/5 px-5 py-4 text-center">
      <p className="text-sm font-semibold text-amber-300">Sign in to save your stats and compete in the weekly challenge</p>
      <button
        onClick={() => void signInWithGoogle()}
        className="mt-3 rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-black transition hover:bg-amber-400"
      >
        Sign in with Google
      </button>
    </div>
  );
}

export default function ResultsPage() {
  const router = useRouter();
  const { user, displayName, avatarUrl } = useAuth();
  const { draft, series, challengeWeek, dailyDate, beatMyLineupId, draftPool, resetGame } = useGame();
  const [challengeUrl, setChallengeUrl] = useState<string | null>(null);
  const [challengeCreating, setChallengeCreating] = useState(false);
  const [challengeSubmitted, setChallengeSubmitted] = useState(false);
  const [savedGameId, setSavedGameId] = useState<string | null>(null);

  // Once the game is saved, silently update the URL so refresh loads /game/<id>
  useEffect(() => {
    if (savedGameId) {
      window.history.replaceState(null, "", `/game/${savedGameId}`);
    }
  }, [savedGameId]);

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

  // If this was a "Beat my lineup" challenge, submit the result
  useEffect(() => {
    if (!beatMyLineupId || !draft || !series || !user || challengeSubmitted) return;
    setChallengeSubmitted(true);
    void completeChallenge(
      beatMyLineupId,
      user.id,
      displayName ?? "Challenger",
      avatarUrl,
      draft.userRoster,
      series
    );
  }, [beatMyLineupId, draft, series, user, displayName, avatarUrl, challengeSubmitted]);

  if (!draft || !series) return null;
  const category = draft.category;

  async function handleCreateChallenge() {
    if (!user || !draft || !series || !draftPool) return;
    setChallengeCreating(true);
    const result = await createChallenge(
      user.id,
      displayName ?? "GM",
      avatarUrl,
      category,
      draftPool,
      draft.userRoster,
      series
    );
    if (result.ok) {
      const url = `${window.location.origin}/challenge/${result.id}`;
      setChallengeUrl(url);
      void navigator.clipboard.writeText(url);
    }
    setChallengeCreating(false);
  }

  function handlePlayAgain() {
    // Full navigation (not router.push) because window.history.replaceState
    // to /game/<id> puts the Next.js router out of sync — a client push from
    // a replaceState'd URL fails silently on the first click.
    const t = Date.now();
    if (challengeWeek) window.location.href = `/draft?challenge=${challengeWeek}&stars=1&t=${t}`;
    else if (dailyDate) window.location.href = `/draft?daily=${dailyDate}&t=${t}`;
    else window.location.href = `/draft?category=${category}&t=${t}`;
  }

  function handleHome() {
    resetGame();
    router.push("/");
  }

  const userAvg = teamStrength(draft.userRoster);
  const cpuAvg = teamStrength(draft.cpuRoster);
  const userChem = chemistryBoost(draft.userRoster, category);
  const cpuChem = chemistryBoost(draft.cpuRoster, category);
  const userChemBonuses = chemistryBonuses(draft.userRoster, category);
  const cpuChemBonuses = chemistryBonuses(draft.cpuRoster, category);

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-10 px-4 py-10">
      <div>
        <h1 className="text-center text-2xl font-extrabold text-white">Final Lineups</h1>
        <div className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-2">
          <div>
            <h2 className="mb-3 text-center text-sm font-semibold uppercase tracking-wide text-amber-400">
              Your Squad &mdash; Avg: {userAvg.toFixed(1)}
              {userChem > 0 && (
                <span className="ml-1 text-emerald-400">(+{userChem.toFixed(1)} chem)</span>
              )}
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
                    chemistryBonus={userChemBonuses[i] || undefined}
                    size="md"
                  />
                ) : null
              )}
            </div>
          </div>
          <div>
            <h2 className="mb-3 text-center text-sm font-semibold uppercase tracking-wide text-neutral-400">
              CPU Squad &mdash; Avg: {cpuAvg.toFixed(1)}
              {cpuChem > 0 && (
                <span className="ml-1 text-emerald-400">(+{cpuChem.toFixed(1)} chem)</span>
              )}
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
                    chemistryBonus={cpuChemBonuses[i] || undefined}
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
              gameId={savedGameId}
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
          {user && draftPool && !challengeWeek && !beatMyLineupId && (
            challengeUrl ? (
              <button
                onClick={() => { void navigator.clipboard.writeText(challengeUrl); }}
                className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-4 py-2.5 text-sm font-bold text-emerald-300 transition hover:bg-emerald-500/20"
              >
                Link copied! Tap to copy again
              </button>
            ) : (
              <button
                onClick={() => void handleCreateChallenge()}
                disabled={challengeCreating}
                className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-2.5 text-sm font-bold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-50"
              >
                {challengeCreating ? "Creating…" : "🔗 Challenge a friend"}
              </button>
            )
          )}
          {beatMyLineupId && (
            <a
              href={`/challenge/${beatMyLineupId}`}
              className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-2.5 text-sm font-bold text-amber-300 transition hover:bg-amber-500/20"
            >
              See challenge results →
            </a>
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
        onSaved={setSavedGameId}
      />

      {!user && (
        <SignInNudge />
      )}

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
