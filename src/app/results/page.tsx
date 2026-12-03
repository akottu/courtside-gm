"use client";

import { trackShare } from "@/data/track";
import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon, { IconText } from "@/components/ui/Icon";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import CopyFallback from "@/components/ui/CopyFallback";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { useGame } from "@/hooks/GameContext";
import { useAuth } from "@/hooks/AuthContext";
import { teamStrength } from "@/domain/simulation/simulation";
import { chemistryBoost, chemistryBonuses } from "@/domain/draft/chemistry";
import { useSeriesRecap } from "@/hooks/useSeriesRecap";
import { createChallenge, completeChallenge } from "@/data/lineupChallenges";

import PlayerCard from "@/components/draft/PlayerCard";
import { draftBoxScores } from "@/domain/simulation/draftBoxScores";
import SeriesResult from "@/components/results/SeriesResult";
import DraftHighlights from "@/components/draft/DraftHighlights";
import DraftHistory from "@/components/draft/DraftHistory";
import GameSaveIndicator from "@/components/results/GameSaveIndicator";
import CopyScoreBlock from "@/components/results/CopyScoreBlock";
import ShareButton, { lineupIds } from "@/components/results/ShareButton";
import ShareCardButton from "@/components/results/ShareCardButton";
import StoryVideoButton from "@/components/results/StoryVideoButton";
import ShareMenu from "@/components/results/ShareMenu";
import type { RosterEntry } from "@/domain/types";
import { ResultActions, ResultButton } from "@/components/draft/ModeResults";
import { useGameOrigin } from "@/hooks/gameOrigin";

function SignInNudge() {
  const { signInWithGoogle } = useAuth();
  return (
    <div className="mx-auto w-full max-w-sm rounded-xl border border-brand-500/30 bg-brand-500/5 px-5 py-4 text-center">
      <p className="text-sm font-semibold text-brand-300">
        Sign in to save your stats and compete in the weekly challenge
      </p>
      <button
        onClick={() => void signInWithGoogle()}
        className="mt-3 rounded-lg bg-brand-500 px-4 py-2 text-sm font-bold text-black transition hover:bg-brand-400"
      >
        Sign in with Google
      </button>
    </div>
  );
}

export default function ResultsPage() {
  const router = useRouter();
  const clipboard = useCopyToClipboard();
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

  // The series result's sound, once, when the result first shows.
  useEffect(() => {
    if (!series) return;
    const won = series.userWins > series.cpuWins;
    const sweep = won && series.cpuWins === 0;
    // A sound that fails to load is skipped: the result is still on screen.
    import("@/components/ui/sounds")
      .then((s) => (sweep ? s.playSweep() : won ? s.playSeriesWin() : s.playSeriesLoss()))
      .catch(() => {});
    // Once: a later change to `series` (it doesn't change here) mustn't replay it.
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
      if (await clipboard.copy(url)) trackShare("challenge");
    }
    setChallengeCreating(false);
  }

  function handlePlayAgain() {
    // Full navigation, a deliberate exception to "use router.push": this page
    // replaceStates its URL to /game/<id>, after which a client push failed
    // silently on the first click.
    const t = Date.now();
    if (challengeWeek) window.location.href = `/draft?challenge=${challengeWeek}&t=${t}`;
    else if (dailyDate) window.location.href = `/draft?daily=${dailyDate}&t=${t}`;
    // The same CPU level carries over (and from Custom Game, the way back too).
    else
      window.location.href = `/draft?category=${category}&replay=1&diff=${draft?.difficulty ?? "starter"}${origin === "custom" ? "&from=custom" : ""}&t=${t}`;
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
    // A random pool you've unlocked (the draft page picks it), against the same CPU level.
    // Full navigation for the same reason as handlePlayAgain.
    const t = Date.now();
    window.location.href = `/draft?category=random&diff=${draft?.difficulty ?? "starter"}&t=${t}`;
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
          <ShareMenu>
            <StoryVideoButton
              roster={draft.userRoster}
              series={series}
              teamScore={userFinal}
              category={category}
              gmName={displayName ?? "GM"}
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
                label="Share a link"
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
            <CopyScoreBlock
              series={series}
              userRoster={draft.userRoster}
              category={category}
              challengeWeek={challengeWeek}
            />
          </ShareMenu>
          {user &&
            draftPool &&
            !challengeWeek &&
            !beatMyLineupId &&
            (challengeUrl && clipboard.failed ? (
              <CopyFallback text={challengeUrl} label="Copy your challenge link" />
            ) : challengeUrl ? (
              <button
                onClick={() => {
                  void clipboard.copy(challengeUrl).then((ok) => ok && trackShare("challenge"));
                }}
                className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-4 py-2.5 text-sm font-bold text-emerald-300 transition hover:bg-emerald-500/20"
              >
                Link copied! Tap to copy again
              </button>
            ) : (
              <button
                onClick={() => void handleCreateChallenge()}
                disabled={challengeCreating}
                className="rounded-xl border border-brand-500/50 bg-brand-500/10 px-4 py-2.5 text-sm font-bold text-brand-300 transition hover:bg-brand-500/20 disabled:opacity-50"
              >
                <IconText text={challengeCreating ? "Creating…" : "🔗 Challenge a friend"} />
              </button>
            ))}
          {beatMyLineupId && (
            <Link
              href={`/challenge/${beatMyLineupId}`}
              className="rounded-xl border border-brand-500/50 bg-brand-500/10 px-4 py-2.5 text-sm font-bold text-brand-300 transition hover:bg-brand-500/20"
            >
              See challenge results <Icon name="arrow_forward" />
            </Link>
          )}
        </div>
      </div>

      <section aria-labelledby="lineups-h" className="flex flex-col gap-3">
        <h2 id="lineups-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
          Final lineups
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="min-w-0 rounded-[18px] border border-neutral-800 bg-surface p-3 sm:p-4">
            <h3 className="mb-2.5 flex h-6 items-center gap-1 px-1 text-xs font-bold uppercase tracking-[0.16em] text-brand-400">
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
          <div className="min-w-0 rounded-[18px] border border-neutral-800 bg-surface p-3 sm:p-4">
            <h3 className="mb-2.5 flex h-6 items-center gap-1 px-1 text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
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
