"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useGame } from "@/lib/GameContext";
import { useAuth } from "@/lib/AuthContext";
import { teamStrength } from "@/lib/simulation";
import { chemistryBoost, chemistryBonuses } from "@/lib/chemistry";
import { useSeriesRecap } from "@/lib/useSeriesRecap";
import { createChallenge, completeChallenge } from "@/lib/challenges";
import { POOL_CONDITIONS } from "@/lib/poolUnlocks";

import PlayerCard from "@/components/PlayerCard";
import SeriesResult from "@/components/SeriesResult";
import DraftHistory from "@/components/DraftHistory";
import GameSaveIndicator from "@/components/GameSaveIndicator";
import CopyScoreBlock from "@/components/CopyScoreBlock";
import ShareButton, { lineupIds } from "@/components/ShareButton";
import ShareCardButton from "@/components/ShareCardButton";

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
  const isTournament = false; // Tournament now uses its own /tournament page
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

  // Play series result sound once on mount
  useEffect(() => {
    if (!series) return;
    const won = series.userWins > series.cpuWins;
    const sweep = won && series.cpuWins === 0;
    if (sweep) {
      import("@/lib/sounds").then((s) => s.playSweep()).catch(() => {});
    } else if (won) {
      import("@/lib/sounds").then((s) => s.playSeriesWin()).catch(() => {});
    } else {
      import("@/lib/sounds").then((s) => s.playSeriesLoss()).catch(() => {});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    if (challengeWeek) window.location.href = `/draft?challenge=${challengeWeek}&t=${t}`;
    else if (dailyDate) window.location.href = `/draft?daily=${dailyDate}&t=${t}`;
    else window.location.href = `/draft?category=${category}&replay=1&t=${t}`;
  }

  function handleHome() {
    resetGame();
    router.push("/");
  }

  const userAvg = teamStrength(draft.userRoster);
  const cpuAvg = teamStrength(draft.cpuRoster);
  const userChem = chemistryBoost(draft.userRoster, category);
  const cpuChem = chemistryBoost(draft.cpuRoster, category);
  // Raw base = average of player ratings with no penalties or chemistry
  const userBase = draft.userRoster.filter(Boolean).reduce((s, e) => s + e!.player.rating, 0) / draft.userRoster.filter(Boolean).length;
  const cpuBase = draft.cpuRoster.filter(Boolean).reduce((s, e) => s + e!.player.rating, 0) / draft.cpuRoster.filter(Boolean).length;
  // Final = base - penalties + chemistry
  const userFinal = userAvg + userChem;
  const cpuFinal = cpuAvg + cpuChem;
  const userChemBonuses = chemistryBonuses(draft.userRoster, category);
  const cpuChemBonuses = chemistryBonuses(draft.cpuRoster, category);

  // Draft highlights — deduplicate so the same player doesn't fill two slots
  const userPlayers = draft.userRoster.filter(Boolean).map((e) => e!);
  const mvp = userPlayers.length > 0 ? userPlayers.reduce((best, e) => (e.player.rating > best.player.rating ? e : best)) : null;
  const userWonBids = draft.history.filter((h) => h.winner === "user" && !h.userPassed && (h.userBid ?? 0) > 0);
  const cheapestWin = userWonBids.slice().sort((a, b) => (a.userBid ?? Infinity) - (b.userBid ?? Infinity))[0] ?? null;
  const priciest = userWonBids.slice().sort((a, b) => (b.userBid ?? 0) - (a.userBid ?? 0))[0] ?? null;
  // Don't show steal if it's the MVP
  const biggestSteal = cheapestWin && mvp && cheapestWin.player.id === mvp.player.id ? null : cheapestWin;
  // Don't show big spend if it's the same player as steal or MVP
  const mostExpensive = priciest &&
    ((biggestSteal && priciest.player.id === biggestSteal.player.id) ||
     (mvp && priciest.player.id === mvp.player.id))
    ? null : priciest;

  // Random new pool for "Try a new pool" button
  function handleNewPool() {
    // Pick a random pool that the user has access to (for "New pool" button)
    const unlocked = POOL_CONDITIONS
      .map((c) => c.poolId)
      .filter((id) => id !== category && id !== "modern-day");
    const pick = unlocked.length > 0 ? unlocked[Math.floor(Math.random() * unlocked.length)] : "modern-day";
    const t = Date.now();
    window.location.href = `/draft?category=${pick}&t=${t}`;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-10 px-4 py-10">
      <div>
        <h1 className="text-center text-2xl font-extrabold text-white">Final Lineups</h1>
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <h2 className="mb-2 text-center text-sm font-semibold uppercase tracking-wide text-amber-400">
              Your Squad &mdash; {userBase.toFixed(1)}
              {userFinal !== userBase && (
                <> →{" "}
                  <span className={userFinal > userBase ? "text-emerald-400" : "text-red-400"}>
                    {userFinal.toFixed(1)}
                  </span>
                </>
              )}
            </h2>
            <div className="flex flex-col gap-1.5">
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
                    size="row"
                  />
                ) : null
              )}
            </div>
          </div>
          <div>
            <h2 className="mb-2 text-center text-sm font-semibold uppercase tracking-wide text-neutral-400">
              CPU Squad &mdash; {cpuBase.toFixed(1)}
              {cpuFinal !== cpuBase && (
                <> →{" "}
                  <span className={cpuFinal > cpuBase ? "text-emerald-400" : "text-red-400"}>
                    {cpuFinal.toFixed(1)}
                  </span>
                </>
              )}
            </h2>
            <div className="flex flex-col gap-1.5">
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
                    size="row"
                  />
                ) : null
              )}
            </div>
          </div>
        </div>
      </div>

      <div>
        <h2 className="mb-4 text-center text-2xl font-extrabold text-white">7-Game Series</h2>
        <SeriesResult series={series} narrative={recap.text} recapSource={recap.source} recapLoading={recap.loading} onRequestAIRecap={recap.fetchAI} />
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <CopyScoreBlock
            series={series}
            userRoster={draft.userRoster}
            category={category}
            challengeWeek={challengeWeek}
          />
          <ShareCardButton
            roster={draft.userRoster}
            series={series}
            avgRating={userFinal}
            category={category}
            playerName={displayName ?? "GM"}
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
        tournamentEntry={isTournament}
        difficulty={draft.difficulty}
        onSaved={setSavedGameId}
      />

      {!user && (
        <SignInNudge />
      )}

      {/* Draft Highlights */}
      {(mvp || biggestSteal || mostExpensive) && (
        <div className="mx-auto w-full max-w-md">
          <h3 className="mb-2 text-center text-xs font-bold uppercase tracking-widest text-neutral-500">Draft Highlights</h3>
          <div className="grid grid-cols-3 gap-2">
            {mvp && (
              <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 px-3 py-2.5 text-center">
                <p className="text-[10px] font-semibold uppercase text-neutral-500">MVP</p>
                <p className="mt-1 text-sm font-bold text-amber-400">{mvp.player.name.split(" ").pop()}</p>
                <p className="text-[11px] text-neutral-500">{mvp.player.rating} OVR</p>
              </div>
            )}
            {biggestSteal && (
              <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 px-3 py-2.5 text-center">
                <p className="text-[10px] font-semibold uppercase text-neutral-500">Steal</p>
                <p className="mt-1 text-sm font-bold text-emerald-400">{biggestSteal.player.name.split(" ").pop()}</p>
                <p className="text-[11px] text-neutral-500">${biggestSteal.userBid ?? 0}</p>
              </div>
            )}
            {mostExpensive && (
              <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 px-3 py-2.5 text-center">
                <p className="text-[10px] font-semibold uppercase text-neutral-500">Big Spend</p>
                <p className="mt-1 text-sm font-bold text-red-400">{mostExpensive.player.name.split(" ").pop()}</p>
                <p className="text-[11px] text-neutral-500">${mostExpensive.userBid ?? 0}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Action buttons */}
      <div className="mx-auto flex w-full max-w-sm flex-col gap-2">
        {!challengeWeek && !dailyDate && (
          <div className="flex gap-2">
            <button
              onClick={handlePlayAgain}
              className="flex-1 rounded-xl bg-amber-500 py-3 font-bold text-black transition hover:bg-amber-400 active:scale-[0.98]"
            >
              Run it back
            </button>
            <button
              onClick={handleNewPool}
              className="flex-1 rounded-xl border border-amber-500/50 bg-amber-500/10 py-3 font-bold text-amber-300 transition hover:bg-amber-500/20 active:scale-[0.98]"
            >
              New pool
            </button>
          </div>
        )}
        {(challengeWeek || dailyDate) && (
          <button
            onClick={handlePlayAgain}
            className="w-full rounded-xl bg-amber-500 py-3 font-bold text-black transition hover:bg-amber-400 active:scale-[0.98]"
          >
            {challengeWeek ? "Try Again" : "Play Again"}
          </button>
        )}
        <button
          onClick={handleHome}
          className="w-full rounded-xl border border-neutral-700 bg-neutral-800 py-2.5 text-sm font-bold text-neutral-400 transition hover:bg-neutral-700 active:scale-[0.98]"
        >
          Home
        </button>
      </div>
    </main>
  );
}
