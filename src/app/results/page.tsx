"use client";

import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import CopyFallback from "@/components/ui/CopyFallback";
import { useGame } from "@/hooks/GameContext";
import { useAuth } from "@/hooks/AuthContext";
import { teamStrength } from "@/domain/simulation/simulation";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";
import { seatTag } from "@/domain/draft/seatTag";
import { wornCourt } from "@/domain/progression/cosmetics";
import { useMyStyle } from "@/hooks/AchievementsContext";
import FinalLineups, { powerLine } from "@/components/draft/FinalLineups";
import { useSeriesRecap } from "@/hooks/useSeriesRecap";

import { draftBoxScores } from "@/domain/simulation/draftBoxScores";
import SeriesResult from "@/components/results/SeriesResult";
import WinChanceBar from "@/components/results/WinChanceBar";
import { seriesOddsGoingIn } from "@/domain/simulation/goingIn";
import ReportCard from "@/components/results/ReportCard";
import { draftFacts, reportCard } from "@/domain/recap/reportCard";
import DraftHighlights from "@/components/draft/DraftHighlights";
import DraftHistory from "@/components/draft/DraftHistory";
import GameSaveIndicator from "@/components/results/GameSaveIndicator";
import CopyScoreBlock from "@/components/results/CopyScoreBlock";
import ShareButton, { lineupIds } from "@/components/results/ShareButton";
import ShareCardButton from "@/components/results/ShareCardButton";
import StoryVideoButton from "@/components/results/StoryVideoButton";
import ShareMenu from "@/components/results/ShareMenu";
import ChallengeCallout from "@/components/results/ChallengeCallout";
import { useChallengeLink } from "@/hooks/useChallengeLink";
import { useSubmitChallengeAttempt } from "@/hooks/useSubmitChallengeAttempt";
import { challengeDraftFrom } from "@/domain/pvp/lineupChallenge";
import FirstDraftResult from "@/components/results/FirstDraftResult";
import { ROSTER_POSITIONS, STARTING_BUDGET, type RosterEntry } from "@/domain/types";
import { ResultActions } from "@/components/draft/ModeResults";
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
  const origin = useGameOrigin();
  const { user, displayName } = useAuth();
  const { draft, series, challengeWeek, dailyDate, beatMyLineupId, fromLink, firstDraft } = useGame();
  const myStyle = useMyStyle();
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

  // This draft as a challenge would keep it (the players dealt, the five, the score): what "Challenge a friend"
  // sends, or, after a challenge's draft, the try saved to its board. The Weekly Challenge is already the same draft
  // for everyone, so it's not sent as one.
  const challengeDraft = useMemo(
    () =>
      // The ten players this draft dealt, in the order they came up (a Daily Draft's whole day's pool is bigger).
      draft && series && !challengeWeek
        ? challengeDraftFrom(draft.category, draft.pool, draft.userRoster, series)
        : null,
    [draft, series, challengeWeek],
  );
  const challengeLink = useChallengeLink(
    beatMyLineupId ? null : challengeDraft,
    series
      ? `Can you beat my five? I went ${series.winner === "user" ? "W" : "L"} ${series.userWins}-${series.cpuWins} on Courtside GM.`
      : "",
  );
  const attempt = useSubmitChallengeAttempt(beatMyLineupId, beatMyLineupId ? challengeDraft : null);

  if (!draft || !series) return null;
  const category = draft.category;

  // Full navigation, as for Play again below.
  const go = (href: string) => {
    window.location.href = href;
  };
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
  // The draft's report card: its GM label and three lines, from the bids.
  const card = reportCard(draftFacts(draft, STARTING_BUDGET));
  const cpuFinal = cpuAvg + cpuChem;
  // The CPU plays on your court, as on the draft board.
  const court = wornCourt(myStyle);

  // Draft highlights
  const userPlayers = draft.userRoster.filter(Boolean).map((e) => e!);

  // Every way to share the result, in the Share menu.
  const shareWays = (
    <>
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
      <CopyScoreBlock series={series} userRoster={draft.userRoster} category={category} challengeWeek={challengeWeek} />
    </>
  );

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1040px] flex-col gap-8 px-4 py-6 sm:px-6 sm:py-8">
      {firstDraft && <FirstDraftResult series={series} onRunItBack={handlePlayAgain} onGo={go} />}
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
                Power <strong className="font-power">{userFinal.toFixed(1)}</strong> vs{" "}
                <span className="font-power">{cpuFinal.toFixed(1)}</span>
              </p>
              <WinChanceBar
                odds={seriesOddsGoingIn(draft.userRoster, draft.cpuRoster, category)}
                won={series.winner === "user"}
              />
            </>
          }
          narrative={recap.text}
          recapSource={recap.source}
          recapLoading={recap.loading}
          onRequestAIRecap={recap.fetchAI}
          boxScores={draftBoxScores(draft, series.games)}
        />
        {challengeDraft && !beatMyLineupId ? (
          // The main ask after a draft: send this five to a friend to beat; every other way to share sits under it.
          <div className="mt-4">
            <ChallengeCallout
              state={challengeLink.state}
              onChallenge={() => void challengeLink.send()}
              more={
                <>
                  {challengeLink.copyFailed && (
                    <CopyFallback text={challengeLink.copyFailed} label="Copy your challenge link" />
                  )}
                  <ShareMenu quiet>{shareWays}</ShareMenu>
                </>
              }
            />
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <ShareMenu>{shareWays}</ShareMenu>
            {beatMyLineupId && (
              <Link
                href={`/challenge/${beatMyLineupId}`}
                className="font-button rounded-xl border border-brand-500/50 bg-brand-500/10 px-4 py-2.5 text-sm font-bold text-brand-300 transition hover:bg-brand-500/20"
              >
                {attempt.state === "failed" ? attempt.error : "See the challenge board"} <Icon name="arrow_forward" />
              </Link>
            )}
          </div>
        )}
      </div>

      {card && (
        <ReportCard
          card={card}
          share={
            <ShareButton
              label="Share"
              className="shrink-0"
              params={{
                k: "result",
                w: series.winner === "user" ? 1 : 0,
                s: `${series.userWins}-${series.cpuWins}`,
                o: "CPU",
                c: category,
                p: lineupIds(draft.userRoster),
              }}
              text={`My draft on Courtside GM: ${card.label.name}. ${card.line} Beat my lineup:`}
            />
          }
        />
      )}

      <section aria-labelledby="lineups-h" className="flex flex-col gap-3">
        <h2 id="lineups-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
          Final lineups
        </h2>
        <FinalLineups
          user={{
            label: "Your Squad",
            roster: draft.userRoster,
            court,
            power: powerLine(userBase, userFinal),
            priced: true,
          }}
          cpu={{
            label: "CPU Squad",
            roster: draft.cpuRoster,
            court,
            power: powerLine(cpuBase, cpuFinal),
            priced: true,
          }}
          category={category}
          slotLabel={(_, i) => ROSTER_POSITIONS[i]}
          penalty={penaltyForSlot}
          tagFor={(side, i) => seatTag(draft, side, side === "user" ? draft.userRoster : draft.cpuRoster, i)}
        />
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
        fromLink={fromLink}
        lineupChallenge={beatMyLineupId}
        difficulty={draft.difficulty}
        onSaved={setSavedGameId}
      />

      {!user && !firstDraft && <SignInNudge />}

      {/* Draft Highlights */}
      <DraftHighlights
        roster={userPlayers}
        winnerRoster={series.winner === "cpu" ? (draft.cpuRoster.filter(Boolean) as RosterEntry[]) : undefined}
        winnerName="CPU"
      />

      {/* Action buttons */}
      <div className="flex w-full flex-col gap-2 border-t border-neutral-900 pt-5">
        <ResultActions
          origin={challengeWeek || dailyDate ? "home" : origin}
          mode="standard"
          onRunItBack={handlePlayAgain}
        />
      </div>
    </main>
  );
}
