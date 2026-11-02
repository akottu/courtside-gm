"use client";

import { Suspense, useCallback, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CATEGORIES } from "@/lib/categories";
import { bestSlotForPosition, canUserBid, forcedRecipient, openSlots, type DraftState } from "@/lib/draft";
import { useGame } from "@/lib/GameContext";
import Header from "@/components/Header";
import PlayerCard from "@/components/PlayerCard";
import RosterSlot from "@/components/RosterSlot";
import BidInput from "@/components/BidInput";
import CountdownTimer from "@/components/CountdownTimer";
import CoinFlipAnimation from "@/components/CoinFlipAnimation";

const PLACEMENT_SECONDS = 7;
const DRAFT_COMPLETE_PAUSE_MS = 4000;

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
  const categoryParam = searchParams.get("category");
  const { draft, submitUserBid, submitUserPass, advanceReveal, placePick, finishDraftAndSimulate, startDraft } = useGame();
  const simulatedRef = useRef(false);
  const initializedRef = useRef(false);

  const validCategory = CATEGORIES.find((c) => c.id === categoryParam);

  // Initialize a fresh draft directly from the URL — don't depend on state
  // set by whatever page linked here, since navigation can outrace it.
  useEffect(() => {
    if (initializedRef.current) return;
    if (!validCategory) {
      router.replace("/");
      return;
    }
    initializedRef.current = true;
    startDraft(validCategory.id);
  }, [validCategory, router, startDraft]);

  useEffect(() => {
    if (draft?.phase === "revealing") {
      // Coin-flip reveals get extra time so the flip animation can play out.
      const delay = draft.reveal?.coinFlip ? 3200 : 1700;
      const t = setTimeout(() => advanceReveal(), delay);
      return () => clearTimeout(t);
    }
  }, [draft?.phase, draft?.reveal, advanceReveal]);

  // Nothing for the user to decide when one roster is already full (the
  // other side must take every remaining player) or when the user can't bid.
  // Resolve the round automatically instead of stalling on a control the
  // user can't meaningfully use.
  const userEligible = draft ? canUserBid(draft) : true;
  const forced = draft ? forcedRecipient(draft) : null;
  const currentPlayer = draft?.currentPlayer ?? null;
  useEffect(() => {
    if (draft?.phase === "bidding" && currentPlayer && (forced || !userEligible)) {
      submitUserPass();
    }
  }, [draft?.phase, currentPlayer, forced, userEligible, submitUserPass]);

  // Position-selection keyboard shortcuts: 1-5 map to PG..C (same order as
  // ROSTER_POSITIONS), placing into that slot if it's open.
  useEffect(() => {
    if (draft?.phase !== "placing") return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const num = Number(e.key);
      if (num >= 1 && num <= 5 && draft?.userRoster[num - 1] === null) {
        e.preventDefault();
        placePick(num - 1);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [draft, placePick]);

  // Pause on the finished rosters before moving on, so the last pick is
  // visible instead of flashing past. The button skips the wait.
  const goToResults = useCallback(() => {
    if (simulatedRef.current) return;
    simulatedRef.current = true;
    finishDraftAndSimulate();
    router.push("/results");
  }, [finishDraftAndSimulate, router]);

  useEffect(() => {
    if (draft?.phase !== "done") return;
    const t = setTimeout(goToResults, DRAFT_COMPLETE_PAUSE_MS);
    return () => clearTimeout(t);
  }, [draft?.phase, goToResults]);

  if (!validCategory) return null;
  if (!draft || draft.category !== validCategory.id) {
    return (
      <main className="flex min-h-screen items-center justify-center text-neutral-500">
        Setting up the draft…
      </main>
    );
  }

  const categoryName = validCategory.name;

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col">
      <Header
        userBudget={draft.userBudget}
        cpuBudget={draft.cpuBudget}
        userSlotsOpen={openSlots(draft.userRoster)}
        cpuSlotsOpen={openSlots(draft.cpuRoster)}
        categoryName={categoryName}
      />

      <div className="flex flex-1 flex-col gap-6 px-4 py-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_minmax(0,320px)_1fr]">
          <div className="order-2 md:order-1">
            <h2 className="mb-2 text-sm font-semibold text-neutral-400">Your Roster</h2>
            <div className="flex flex-col gap-2">
              {draft.userRoster.map((entry, i) => (
                <RosterSlot key={i} entry={entry} index={i} placeable={draft.phase === "placing"} onPlace={placePick} />
              ))}
            </div>
          </div>

          <div className="order-1 flex flex-col items-center gap-4 md:order-2">
            {draft.phase === "revealing" && draft.reveal ? (
              <RevealPanel reveal={draft.reveal} />
            ) : draft.currentPlayer ? (
              <PlayerCard player={draft.currentPlayer} />
            ) : null}

            {draft.phase === "bidding" && (
              <BidInput
                key={draft.currentPlayer?.id}
                budget={draft.userBudget}
                disabled={!canUserBid(draft) || forced !== null}
                disabledReason={
                  forced === "user"
                    ? "The CPU's roster is full — the remaining players go to you."
                    : openSlots(draft.userRoster) === 0
                      ? "Your roster is full — the CPU is drafting the rest automatically…"
                      : "You're out of budget — the CPU is drafting the rest automatically…"
                }
                onSubmit={submitUserBid}
                onPass={submitUserPass}
              />
            )}

            {draft.phase === "done" && (
              <div className="animate-pop flex w-full flex-col items-center gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-6 text-center">
                <p className="text-lg font-extrabold text-amber-300">Draft complete!</p>
                <p className="text-sm text-neutral-400">Here are the final rosters. Tipping off the series shortly…</p>
                <button
                  onClick={goToResults}
                  className="mt-1 rounded-xl bg-amber-500 px-5 py-2 font-bold text-black transition hover:bg-amber-400 active:scale-[0.98]"
                >
                  Start the series
                </button>
              </div>
            )}

            {draft.phase === "placing" && draft.pendingEntry && (
              <div className="flex w-full flex-col items-center gap-3">
                <CountdownTimer
                  seconds={PLACEMENT_SECONDS}
                  label="Time to place"
                  onExpire={() => placePick(bestSlotForPosition(draft.pendingEntry!.player.positions, draft.userRoster))}
                />
                <p className="animate-pop rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-center text-sm font-semibold text-amber-300">
                  You won {draft.pendingEntry.player.name}! Choose a roster slot (press 1-5).
                </p>
              </div>
            )}
          </div>

          <div className="order-3">
            <h2 className="mb-2 text-sm font-semibold text-neutral-400">CPU Roster</h2>
            <div className="flex flex-col gap-2">
              {draft.cpuRoster.map((entry, i) => (
                <RosterSlot key={i} entry={entry} index={i} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

function RevealPanel({ reveal }: { reveal: NonNullable<DraftState["reveal"]> }) {
  if (reveal.forced) {
    const toUser = reveal.winner === "user";
    return (
      <div className="animate-pop flex w-full flex-col items-center gap-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-6 text-center">
        <p className="text-sm text-neutral-400">{reveal.player.name}</p>
        <p className="text-xs text-neutral-500">
          {toUser ? "The CPU's roster is full." : "Your roster is full."}
        </p>
        <p className={`text-lg font-bold ${toUser ? "text-amber-400" : "text-red-400"}`}>
          {toUser ? "He's yours for $0." : "He goes to the CPU for $0."}
        </p>
      </div>
    );
  }

  const winnerText =
    reveal.winner === "user"
      ? "You win the bid!"
      : reveal.winner === "cpu"
        ? "CPU wins the bid."
        : "Tied — back in the pool.";

  return (
    <div className="animate-pop flex w-full flex-col items-center gap-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-6 text-center">
      <p className="text-sm text-neutral-400">{reveal.player.name}</p>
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

      {reveal.coinFlip && reveal.winner ? (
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
