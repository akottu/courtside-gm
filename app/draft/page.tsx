"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { poolName } from "@/lib/pools";
import { canUserBid, openSlots, type DraftState } from "@/lib/draft";
import { penaltyForSlot } from "@/lib/positionPenalty";
import { useGame } from "@/lib/GameContext";
import Header from "@/components/Header";
import PlayerCard from "@/components/PlayerCard";
import PlayerSilhouette from "@/components/PlayerSilhouette";
import RosterSlot from "@/components/RosterSlot";
import BidInput from "@/components/BidInput";
import CoinFlipAnimation from "@/components/CoinFlipAnimation";
import DraftTutorial from "@/components/DraftTutorial";
import { useAuth } from "@/lib/AuthContext";
import { parseDifficulty } from "@/lib/cpu";
import { chemistryBonuses, teammatePairs } from "@/lib/chemistry";
import { currentChallenge } from "@/lib/challenge";
import { fetchChallenge } from "@/lib/challenges";
import { isValidPoolId } from "@/lib/pools";
import { dailyTheme } from "@/lib/dailyThemes";
import { isPoolUnlocked } from "@/lib/poolUnlocks";
import { useCoins } from "@/lib/useCoins";
import { useWins } from "@/lib/useWins";
import { useScrollIntoView } from "@/lib/useScrollIntoView";
import playersData from "@/data/players.json";
import type { Player } from "@/lib/types";

// How long each free end-of-draft transfer stays on screen. Long enough to
// read the name off the card, short enough that five of them don't drag.
const FREE_AWARD_MS = 1600;

export default function DraftPage() {
  return (
    <Suspense fallback={null}>
      <DraftPageInner />
    </Suspense>
  );
}

function DraftPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const challengeParam = searchParams.get("challenge");
  const dailyParam = searchParams.get("daily");
  const beatMyLineupParam = searchParams.get("beatMyLineup");
  const starsOnly = searchParams.get("stars") === "1";
  const scrubsOnly = searchParams.get("scrubs") === "1";
  // A challenge link must be for the week that's open right now, and needs a
  // signed-in player so the run can go on the standings.
  const challenge = challengeParam ? currentChallenge() : null;
  const challengeValid = !challengeParam || challenge?.week === challengeParam;
  const categoryParam = challenge ? challenge.category : searchParams.get("category");
  const { loading: authLoading, user } = useAuth();
  const { wins, loading: winsLoading } = useWins();
  const { purchasedPools, unlockedPools, loading: coinsLoading } = useCoins();
  const { draft, submitUserBid, submitUserPass, advanceReveal, advanceFreeAward, placePick, finishDraftAndSimulate, startDraft, startDailyDraft, startChallengeDraft } = useGame();
  const [simulated, setSimulated] = useState(false);
  const initializedRef = useRef(false);

  const validCategory = (!dailyParam && !beatMyLineupParam && categoryParam && isValidPoolId(categoryParam)) ? categoryParam : undefined;

  // Reset refs when search params change (e.g. Play Again with &t= bust).
  const paramsKey = searchParams.toString();
  useEffect(() => {
    initializedRef.current = false;
    setSimulated(false);
  }, [paramsKey]);

  // Initialize a fresh draft directly from the URL — don't depend on state
  // set by whatever page linked here, since navigation can outrace it.
  useEffect(() => {
    if (initializedRef.current) return;

    // "Beat my lineup" challenge draft
    if (beatMyLineupParam) {
      initializedRef.current = true;
      void fetchChallenge(beatMyLineupParam).then((r) => {
        if (!r.ok) { router.replace("/"); return; }
        const allPlayers = playersData as Player[];
        const playerMap = new Map(allPlayers.map((p) => [p.id, p]));
        const pool = (r.challenge.pool as number[]).map((id) => playerMap.get(id)).filter(Boolean) as Player[];
        if (pool.length < 10) { router.replace("/"); return; }
        startChallengeDraft(beatMyLineupParam, r.challenge.category, pool);
      });
      return;
    }

    // Daily themed draft
    if (dailyParam) {
      const daily = dailyTheme();
      if (daily.dateLabel !== dailyParam || daily.pool.length < 10) {
        router.replace("/");
        return;
      }
      initializedRef.current = true;
      startDailyDraft(daily.dateLabel, daily.theme.id, daily.pool);
      return;
    }

    if (!validCategory || !challengeValid) {
      router.replace("/");
      return;
    }
    if (challenge) {
      if (authLoading) return;
      if (!user) {
        router.replace("/");
        return;
      }
    }
    // Pool unlock check — skip for weekly challenges and replays (user just played this pool)
    const isReplay = searchParams.get("replay") === "1";
    if (!challenge && !isReplay && !winsLoading && !coinsLoading && !isPoolUnlocked(validCategory, wins, purchasedPools, unlockedPools)) {
      router.replace("/play/cpu");
      return;
    }
    // Wait for wins/coins to load before starting a non-challenge/non-replay draft
    if (!challenge && !isReplay && (winsLoading || coinsLoading)) return;
    const diffParam = searchParams.get("diff");
    const baseDifficulty = parseDifficulty(diffParam);
    // Weekly challenge is always hard CPU
    const difficulty = challenge ? "hard" : baseDifficulty;
    initializedRef.current = true;
    startDraft(validCategory, challenge?.week ?? null, challenge ? true : starsOnly, difficulty, scrubsOnly);
  }, [validCategory, challengeValid, challenge, dailyParam, authLoading, user, router, startDraft, startDailyDraft, starsOnly, scrubsOnly, wins, winsLoading, purchasedPools, unlockedPools, coinsLoading, searchParams]);

  useEffect(() => {
    if (draft?.phase === "revealing" && draft.reveal) {
      // Play bid result sound
      const winner = draft.reveal.winner;
      if (winner === "user") {
        import("@/lib/sounds").then((s) => s.playBidWin()).catch(() => {});
      } else if (winner === "cpu") {
        import("@/lib/sounds").then((s) => s.playBidLoss()).catch(() => {});
      }
      // Coin-flip reveals get extra time so the flip animation can play out.
      const delay = draft.reveal.coinFlip ? 3200 : 1700;
      const t = setTimeout(() => advanceReveal(), delay);
      return () => clearTimeout(t);
    }
  }, [draft?.phase, draft?.reveal, advanceReveal]);

  // Walks the end-of-draft free transfers one at a time. Keyed on autoAward
  // as well as phase so the timer restarts for each player handed over, and
  // the last one gets its full time on screen before the draft finishes.
  useEffect(() => {
    if (draft?.phase !== "auto-awarding") return;
    const t = setTimeout(() => advanceFreeAward(), FREE_AWARD_MS);
    return () => clearTimeout(t);
  }, [draft?.phase, draft?.autoAward, advanceFreeAward]);

  // Once the user is out of budget, there's no bid for them to choose —
  // they automatically bid $0 on every remaining player (and can still win
  // it for free if the CPU doesn't outbid them).
  const userEligible = draft ? canUserBid(draft) : true;
  const currentPlayer = draft?.currentPlayer ?? null;
  useEffect(() => {
    if (draft?.phase === "bidding" && currentPlayer && !userEligible) {
      submitUserBid(0);
    }
  }, [draft?.phase, currentPlayer, userEligible, submitUserBid]);

  // Position-selection keyboard shortcuts: 1-5 map to PG..C (same order as
  // ROSTER_POSITIONS), placing into that slot if it's currently offered.
  useEffect(() => {
    if (draft?.phase !== "placing") return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const num = Number(e.key);
      if (num >= 1 && num <= 5 && draft?.placementOptions?.includes(num - 1)) {
        e.preventDefault();
        placePick(num - 1);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [draft, placePick]);

  // When the draft finishes, simulate the series and navigate to results.
  // Pass the draft directly so there's no ref/state timing issue.
  useEffect(() => {
    if (draft?.phase === "done" && !simulated) {
      setSimulated(true);
      const result = finishDraftAndSimulate(draft);
      if (result) {
        router.push("/results");
      }
    }
  }, [draft, simulated, finishDraftAndSimulate, router]);

  // After a bid resolves, keep the result (and the slot prompt) on screen.
  const centerRef = useScrollIntoView<HTMLDivElement>(draft ? `${draft.phase}-${draft.history.length}` : null);

  // Daily themed draft: get the theme name from the dailyTheme lookup
  const dailyInfo = dailyParam ? dailyTheme() : null;
  const isDailyDraft = Boolean(dailyParam && dailyInfo);

  const isBeatMyLineup = Boolean(beatMyLineupParam);
  if (!validCategory && !isDailyDraft && !isBeatMyLineup) return null;
  if (!draft) {
    return (
      <main className="flex min-h-screen items-center justify-center text-neutral-500">
        Setting up the draft…
      </main>
    );
  }

  const catName = isDailyDraft
    ? `${dailyInfo!.theme.emoji} ${dailyInfo!.theme.name}`
    : isBeatMyLineup
      ? "Beat My Lineup"
      : poolName(validCategory!);

  // Case B (2-3 zero-penalty slots to choose from) offers only those slots
  // and a 5s timer. Case C (no zero-penalty slot at all) offers every open
  // slot, with each one's penalty shown, and a longer 7s timer. Case A (one
  // slot, or one zero-penalty slot) never reaches "placing" at all — it's
  // auto-placed instantly.
  const isPenaltyMode = draft.placementOptions !== null && draft.placementOptions.length === openSlots(draft.userRoster);

  // Chemistry: find which slots share a team jersey
  const userChemBonuses = chemistryBonuses(draft.userRoster, draft.category);
  const userChemPairs = teammatePairs(draft.userRoster, draft.category);
  const userChemSlots = new Set<number>();
  userChemPairs.forEach((info) => {
    for (const s of info.slots) userChemSlots.add(s);
  });

  const cpuChemBonuses = chemistryBonuses(draft.cpuRoster, draft.category);
  const cpuChemPairs = teammatePairs(draft.cpuRoster, draft.category);
  const cpuChemSlots = new Set<number>();
  cpuChemPairs.forEach((info) => {
    for (const s of info.slots) cpuChemSlots.add(s);
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col">
      <DraftTutorial />
      <Header
        userBudget={draft.userBudget}
        cpuBudget={draft.cpuBudget}
        userSlotsOpen={openSlots(draft.userRoster)}
        cpuSlotsOpen={openSlots(draft.cpuRoster)}
        categoryName={challenge ? `Weekly Challenge · ${catName}` : catName}
      />

      <div className="flex flex-1 flex-col gap-6 px-4 py-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_minmax(0,320px)_1fr]">
          <div className="order-2 md:order-1">
            <h2 className="mb-2 text-sm font-semibold text-neutral-400">Your Roster</h2>
            <div className="flex flex-col gap-2">
              {draft.userRoster.map((entry, i) => (
                <RosterSlot
                  key={i}
                  entry={entry}
                  index={i}
                  placeable={draft.phase === "placing" && (draft.placementOptions?.includes(i) ?? false)}
                  penalty={
                    isPenaltyMode && draft.pendingEntry ? penaltyForSlot(draft.pendingEntry.player.positions, i) : undefined
                  }
                  chemistrySlots={userChemSlots}
                  chemistryBonus={userChemBonuses[i]}
                  category={draft.category}
                  onPlace={placePick}
                />
              ))}
            </div>
          </div>

          <div ref={centerRef} className="order-1 flex flex-col items-center gap-4 md:order-2">
            {draft.phase === "auto-awarding" && draft.autoAward ? (
              <FreeAwardPanel autoAward={draft.autoAward} />
            ) : draft.phase === "revealing" && draft.reveal ? (
              <RevealPanel reveal={draft.reveal} />
            ) : draft.phase === "placing" && draft.reveal ? (
              // Keep the bids in view while you pick a slot, compact so the
              // roster sits right underneath on a phone.
              <RevealPanel reveal={draft.reveal} compact />
            ) : draft.currentPlayer ? (
              <PlayerCard player={draft.currentPlayer} showRating size={draft.phase === "bidding" ? "md" : "lg"} />
            ) : null}

            {draft.phase === "bidding" && (
              <BidInput
                key={draft.currentPlayer?.id}
                budget={draft.userBudget}
                opponentBudget={draft.cpuBudget}
                disabled={!canUserBid(draft)}
                disabledReason="You're out of budget — you'll automatically bid $0 on the rest (still winning any that go uncontested)."
                onSubmit={submitUserBid}
                onPass={submitUserPass}
                timed={false}
              />
            )}

            {draft.phase === "placing" && draft.pendingEntry && draft.placementOptions && (
              <div className="flex w-full flex-col items-center gap-3">
                <p className="animate-pop rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-center text-sm font-semibold text-amber-300">
                  {isPenaltyMode
                    ? `You won ${draft.pendingEntry.player.name}! No open slot is a natural fit — pick one (penalty shown, press 1-5).`
                    : `You won ${draft.pendingEntry.player.name}! Choose a roster slot (press 1-5).`}
                </p>
              </div>
            )}
          </div>

          <div className="order-3">
            <h2 className="mb-2 text-sm font-semibold text-neutral-400">CPU Roster</h2>
            <div className="flex flex-col gap-2">
              {draft.cpuRoster.map((entry, i) => (
                <RosterSlot
                  key={i}
                  entry={entry}
                  index={i}
                  chemistrySlots={cpuChemSlots}
                  chemistryBonus={cpuChemBonuses[i]}
                  category={draft.category}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

// Shown while the remaining pool is handed to whichever side still has
// roster room, one player at a time.
function FreeAwardPanel({ autoAward }: { autoAward: NonNullable<DraftState["autoAward"]> }) {
  const { player, side } = autoAward;
  const youReceive = side === "user";

  return (
    <div className="flex w-full flex-col items-center gap-3">
      {/* Keyed so the card animation replays for each new player. */}
      <PlayerCard key={player.id} player={player} showRating size="md" className="animate-pop" />
      <p
        className={`animate-pop rounded-xl border px-4 py-2 text-center text-sm font-semibold ${
          youReceive
            ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
            : "border-neutral-700 bg-neutral-900 text-neutral-400"
        }`}
      >
        {youReceive ? `You receive ${player.name} for free!` : `CPU receives ${player.name} for free!`}
      </p>
      <p className="text-xs text-neutral-600">
        {youReceive ? "The CPU's roster is full" : "Your roster is full"} &mdash; the rest of the pool is being
        assigned.
      </p>
    </div>
  );
}

function RevealPanel({ reveal, compact = false }: { reveal: NonNullable<DraftState["reveal"]>; compact?: boolean }) {
  const winnerText =
    reveal.winner === "user"
      ? "You win the bid!"
      : reveal.winner === "cpu"
        ? "CPU wins the bid."
        : "Tied — back in the pool.";

  return (
    <div
      className={`flex w-full flex-col items-center rounded-2xl border border-neutral-800 bg-neutral-900 text-center ${
        compact ? "gap-1.5 p-3" : "animate-pop gap-3 p-6"
      }`}
    >
      <div className="flex items-center gap-2.5">
        <PlayerSilhouette
          teams={reveal.player.teams}
          number={reveal.player.number}
          name={reveal.player.name}
          className="h-10 w-10"
        />
        <p className="text-sm text-neutral-400">{reveal.player.name}</p>
      </div>
      <div className="flex items-center gap-6">
        <div>
          <p className="text-xs text-neutral-500">You</p>
          <p className="font-mono text-2xl font-bold text-white">{reveal.userPassed ? "Pass" : `$${reveal.userBid}`}</p>
        </div>
        <span className="text-neutral-600">vs</span>
        <div>
          <p className="text-xs text-neutral-500">CPU</p>
          <p className="font-mono text-2xl font-bold text-white">{reveal.cpuPassed ? "Pass" : `$${reveal.cpuBid}`}</p>
        </div>
      </div>

      {compact ? (
        <p className={`text-sm font-bold ${reveal.winner === "user" ? "text-amber-400" : "text-red-400"}`}>
          {winnerText}
          {reveal.coinFlip ? " (coin flip)" : ""}
        </p>
      ) : reveal.coinFlip && reveal.winner ? (
        <CoinFlipAnimation winner={reveal.winner} />
      ) : (
        <>
          {reveal.tie && <p className="text-xs text-amber-400">No decision — back of the queue.</p>}
          <p
            className={`text-lg font-bold ${
              reveal.winner === "user" ? "text-amber-400" : reveal.winner === "cpu" ? "text-red-400" : "text-neutral-400"
            }`}
          >
            {winnerText}
          </p>
        </>
      )}
    </div>
  );
}
