"use client";

import { trackShare } from "@/lib/track";
import { PoolLabel } from "@/components/TeamBadge";
import Icon, { IconText } from "@/components/Icon";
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
import { draftBoxScores } from "@/lib/draftBoxScores";
import SeriesResult from "@/components/SeriesResult";
import DraftHighlights from "@/components/DraftHighlights";
import DraftHistory from "@/components/DraftHistory";
import GameSaveIndicator from "@/components/GameSaveIndicator";
import CopyScoreBlock from "@/components/CopyScoreBlock";
import ShareButton, { lineupIds } from "@/components/ShareButton";
import ShareCardButton from "@/components/ShareCardButton";
import type { RosterEntry } from "@/lib/types";
import { ResultActions, ResultButton } from "@/components/draft/ModeResults";
import { useGameOrigin } from "@/lib/gameOrigin";

function SignInNudge() {
  const { signInWithGoogle } = useAuth();
  return (
    <div className="mx-auto w-full max-w-sm rounded-xl border border-amber-500/30 bg-amber-500/5 px-5 py-4 text-center">
      <p className="text-sm font-semibold text-amber-300">
        Sign in to save your stats and compete in the weekly challenge
      </p>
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
  const origin = useGameOrigin();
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
    // What the page shows: penalties and chemistry both counted.
    strengths: draft
      ? {
          user: teamStrength(draft.userRoster) + chemistryBoost(draft.userRoster, draft.category),
          cpu: teamStrength(draft.cpuRoster) + chemistryBoost(draft.cpuRoster, draft.category),
        }
      : undefined,
  });

  // If this was a "Beat my lineup" challenge, submit the result
  useEffect(() => {
    if (!beatMyLineupId || !draft || !series || !user || challengeSubmitted) return;
    setChallengeSubmitted(true);
    void completeChallenge(beatMyLineupId, user.id, displayName ?? "Challenger", avatarUrl, draft.userRoster, series);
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
      series,
    );
    if (result.ok) {
      const url = `${window.location.origin}/challenge/${result.id}`;
      setChallengeUrl(url);
      void navigator.clipboard.writeText(url);
      trackShare("challenge");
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
    // From Custom Game, the same CPU level and the way back carry over.
    else
      window.location.href = `/draft?category=${category}&replay=1${origin === "custom" ? `&diff=${draft?.difficulty ?? "starter"}&from=custom` : ""}&t=${t}`;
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
  const userBase =
    draft.userRoster.filter(Boolean).reduce((s, e) => s + e!.player.rating, 0) /
    draft.userRoster.filter(Boolean).length;
  const cpuBase =
    draft.cpuRoster.filter(Boolean).reduce((s, e) => s + e!.player.rating, 0) / draft.cpuRoster.filter(Boolean).length;
  // Final = base - penalties + chemistry
  const userFinal = userAvg + userChem;
  const cpuFinal = cpuAvg + cpuChem;
  const userChemBonuses = chemistryBonuses(draft.userRoster, category);
  const cpuChemBonuses = chemistryBonuses(draft.cpuRoster, category);

  // Draft highlights
  const userPlayers = draft.userRoster.filter(Boolean).map((e) => e!);

  // Random new pool for "Try a new pool" button
  function handleNewPool() {
    // Pick a random pool that the user has access to (for "New pool" button)
    const unlocked = POOL_CONDITIONS.map((c) => c.poolId).filter((id) => id !== category && id !== "modern-day");
    const pick = unlocked.length > 0 ? unlocked[Math.floor(Math.random() * unlocked.length)] : "modern-day";
    const t = Date.now();
    window.location.href = `/draft?category=${pick}&t=${t}`;
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1040px] flex-col gap-8 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <SeriesResult
          series={series}
          gamesTitle="The series"
          bannerExtra={
            <>
              <p className="flex flex-wrap items-center justify-center gap-x-1.5 text-[13px] text-neutral-300">
                <PoolLabel id={category} /> · vs CPU
              </p>
              <p className="text-[15px] text-neutral-200">
                Team score <strong className="font-mono">{userFinal.toFixed(1)}</strong> vs{" "}
                <span className="font-mono">{cpuFinal.toFixed(1)}</span>
              </p>
            </>
          }
          narrative={recap.text}
          recapSource={recap.source}
          recapLoading={recap.loading}
          onRequestAIRecap={recap.fetchAI}
          boxScores={draftBoxScores(draft, series.games)}
        />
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
          {user &&
            draftPool &&
            !challengeWeek &&
            !beatMyLineupId &&
            (challengeUrl ? (
              <button
                onClick={() => {
                  void navigator.clipboard.writeText(challengeUrl);
                  trackShare("challenge");
                }}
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
                <IconText text={challengeCreating ? "Creating…" : "🔗 Challenge a friend"} />
              </button>
            ))}
          {beatMyLineupId && (
            <a
              href={`/challenge/${beatMyLineupId}`}
              className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-2.5 text-sm font-bold text-amber-300 transition hover:bg-amber-500/20"
            >
              See challenge results <Icon name="arrow_forward" />
            </a>
          )}
        </div>
      </div>

      <section aria-labelledby="lineups-h" className="flex flex-col gap-3">
        <h2 id="lineups-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
          Final lineups
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="min-w-0 rounded-[18px] border border-neutral-800 bg-[#121212] p-3 sm:p-4">
            <h3 className="mb-2.5 px-1 text-xs font-bold uppercase tracking-[0.16em] text-amber-400">
              Your Squad &mdash; {userBase.toFixed(1)}
              {userFinal !== userBase && (
                <>
                  {" "}
                  <Icon name="arrow_forward" />{" "}
                  <span className={userFinal > userBase ? "text-emerald-400" : "text-red-400"}>
                    {userFinal.toFixed(1)}
                  </span>
                </>
              )}
            </h3>
            <div className="flex flex-col gap-1.5">
              {draft.userRoster.map((entry, i) =>
                entry ? (
                  <PlayerCard
                    key={i}
                    player={entry.player}
                    showRating
                    yourBid={entry.paid}
                    opponentBid={entry.cpuBid}
                    autoAssigned={entry.auto}
                    youPassed={entry.userPassed}
                    opponentPassed={entry.cpuPassed}
                    slotIndex={i}
                    chemistryBonus={userChemBonuses[i] || undefined}
                    size="row"
                  />
                ) : null,
              )}
            </div>
          </div>
          <div className="min-w-0 rounded-[18px] border border-neutral-800 bg-[#121212] p-3 sm:p-4">
            <h3 className="mb-2.5 px-1 text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
              CPU Squad &mdash; {cpuBase.toFixed(1)}
              {cpuFinal !== cpuBase && (
                <>
                  {" "}
                  <Icon name="arrow_forward" />{" "}
                  <span className={cpuFinal > cpuBase ? "text-emerald-400" : "text-red-400"}>
                    {cpuFinal.toFixed(1)}
                  </span>
                </>
              )}
            </h3>
            <div className="flex flex-col gap-1.5">
              {draft.cpuRoster.map((entry, i) =>
                entry ? (
                  <PlayerCard
                    key={i}
                    player={entry.player}
                    showRating
                    yourBid={entry.paid}
                    opponentBid={entry.cpuBid}
                    autoAssigned={entry.auto}
                    youPassed={entry.userPassed}
                    opponentPassed={entry.cpuPassed}
                    slotIndex={i}
                    chemistryBonus={cpuChemBonuses[i] || undefined}
                    size="row"
                  />
                ) : null,
              )}
            </div>
          </div>
        </div>
      </section>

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

      {!user && <SignInNudge />}

      {/* Draft Highlights */}
      <DraftHighlights
        roster={userPlayers}
        winnerRoster={series.winner === "cpu" ? (draft.cpuRoster.filter(Boolean) as RosterEntry[]) : undefined}
        winnerName="CPU"
      />

      {/* Action buttons */}
      <div className="flex w-full flex-col gap-2 border-t border-neutral-900 pt-5">
        {challengeWeek || dailyDate ? (
          <>
            <ResultButton onClick={handlePlayAgain}>Run it back</ResultButton>
            <ResultButton variant="quiet" onClick={handleHome}>
              Home
            </ResultButton>
          </>
        ) : (
          <ResultActions origin={origin} onRunItBack={handlePlayAgain} onNewPool={handleNewPool} />
        )}
      </div>
    </main>
  );
}
