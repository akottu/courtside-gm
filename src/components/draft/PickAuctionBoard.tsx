"use client";

import type { ReactNode } from "react";
import Icon from "@/components/ui/Icon";
import PlayerCard from "./PlayerCard";
import type { DraftState } from "@/domain/draft/draft";

/**
 * Pick Auction (src/domain/modes/pickAuction): the board and where the round
 * stands. While bidding: which pick is up, who has the edge on a tie, and the
 * last pick. Once a round is won: what each side bid, and for the winner the
 * board as buttons (tap a player and he's yours). On the other side's pick
 * it's there to plan with.
 */
export default function PickAuctionBoard({
  draft,
  onPick,
  opponent = "CPU",
  disabled = false,
  controls,
}: {
  /** Your bid for the pick, under the round's status (so it sits above the board). */
  controls?: ReactNode;
  /** From the viewer's own side. */
  draft: DraftState;
  onPick?: (playerId: number) => void;
  opponent?: string;
  /** While your pick is on its way (head-to-head). */
  disabled?: boolean;
}) {
  const pick = draft.pick;
  if (!pick) return null;
  const made = draft.history.filter((h) => !h.autoAwarded).length;
  const total = draft.userRoster.length + draft.cpuRoster.length;
  const last = draft.history.filter((h) => !h.autoAwarded).at(-1);
  const won = draft.phase === "nominating" ? pick.won : null;
  const mine = won?.side === "user" && !!onPick;
  const board = [...draft.queue].sort((a, b) => b.rating - a.rating);
  const bids = won
    ? `You bid $${won.userBid}${won.userPassed ? " (pass)" : ""}, ${opponent} $${won.cpuBid}${won.cpuPassed ? " (pass)" : ""}${won.tie ? " · tie, the edge decided it" : ""}`
    : null;

  return (
    <div className="flex w-full flex-col gap-2.5">
      {last && !won && (
        <p className="animate-pop text-center text-xs text-neutral-400" key={made}>
          {last.winner === "user" ? "You took" : `${opponent} took`}{" "}
          <span className="font-semibold text-neutral-100">{last.player.name}</span> for{" "}
          <span className="font-money">${last.amountPaid}</span>
        </p>
      )}

      {won ? (
        <div
          className={`animate-pop rounded-xl border px-4 py-2.5 text-center ${
            won.side === "user" ? "border-amber-400/40 bg-amber-400/10" : "border-neutral-800 bg-neutral-900/50"
          }`}
        >
          {mine ? (
            <p className="text-sm font-bold text-amber-300">
              <Icon name="counter_1" /> You won the pick for ${won.price}: tap a player
            </p>
          ) : (
            <p className="animate-pulse text-sm font-semibold text-neutral-300">
              <Icon name="counter_1" /> {won.side === "user" ? "You" : opponent} won the pick for ${won.price}
              {won.side === "user" ? "" : ", choosing…"}
            </p>
          )}
          <p className="text-2xs text-neutral-400">{bids}</p>
        </div>
      ) : draft.phase === "bidding" ? (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 px-4 py-2.5 text-center">
          <p className="text-sm font-bold text-amber-200">
            <Icon name="counter_1" /> Bid for pick {made + 1} of {total}
          </p>
          <p className="text-2xs text-neutral-400">
            The higher bid takes anyone below. A tie goes to{" "}
            <span className="font-semibold text-neutral-200">{pick.edge === "user" ? "you" : opponent}</span> (the
            edge), then the edge switches.
          </p>
        </div>
      ) : null}

      {draft.phase === "bidding" && controls}

      <div
        role="group"
        aria-label="Players on the board"
        className="flex max-h-[26rem] flex-col gap-1.5 overflow-y-auto pr-0.5"
      >
        {board.map((p) =>
          mine ? (
            <button
              key={p.id}
              disabled={disabled}
              onClick={() => onPick?.(p.id)}
              className="rounded-xl text-left transition hover:ring-1 hover:ring-amber-400 disabled:opacity-50"
            >
              <PlayerCard player={p} showRating size="row" />
            </button>
          ) : (
            <div key={p.id}>
              <PlayerCard player={p} showRating size="row" />
            </div>
          ),
        )}
      </div>
    </div>
  );
}
