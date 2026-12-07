"use client";

import { useState } from "react";
import Icon, { IconText } from "@/components/ui/Icon";
import TierRating from "@/components/ui/TierRating";
import type { GroupState } from "@/domain/pvp/groupDraft";

// Columns: # · rating · player · your bid · who won it, for how much.
const GRID =
  "grid grid-cols-[1.5rem_1.75rem_minmax(0,1fr)_3rem_7rem] items-center gap-1.5 sm:grid-cols-[1.75rem_2rem_minmax(0,1fr)_3.5rem_9rem] sm:gap-2";

/** Every player settled so far in a round-by-round group draft, latest first. */
export default function GroupDraftHistory({ state, me }: { state: GroupState; me: number }) {
  const [open, setOpen] = useState(false);
  if (state.history.length === 0) return null;
  const teams = state.teams;
  const mineWon = (winner: number | null) =>
    winner !== null && (winner === me || (!!teams && me >= 0 && teams[me] === teams[winner]));
  const winnerName = (winner: number) =>
    teams
      ? mineWon(winner)
        ? "Your team"
        : `Team ${teams[winner] + 1}`
      : winner === me
        ? "You"
        : state.seats[winner].name;
  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-5 py-4 text-left"
        aria-expanded={open}
      >
        <span className="text-sm font-bold uppercase tracking-widest text-brand-400">Draft history</span>
        <span className="text-neutral-500">
          <Icon name={open ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </span>
      </button>
      {open && (
        <div className="border-t border-neutral-800 px-2 py-3 sm:px-4">
          <div className={`${GRID} px-2 pb-1.5 text-3xs font-bold uppercase tracking-wider text-neutral-600 sm:px-3`}>
            <span className="text-center">#</span>
            <span className="text-center">Ovr</span>
            <span>Player</span>
            <span className="text-center">You</span>
            <span className="text-right">Won by</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {[...state.history].reverse().map((h) => {
              const mine = h.bids.find((b) => b.seat === me);
              const won = mineWon(h.winner);
              return (
                <div
                  key={h.round}
                  className={`${GRID} rounded-xl px-2 py-2 sm:px-3 ${
                    won
                      ? "border border-green-900/30 bg-green-950/20"
                      : h.how === "requeued"
                        ? "border border-yellow-900/30 bg-yellow-950/20"
                        : "bg-neutral-800/30"
                  }`}
                >
                  <span className="flex h-6 w-6 items-center justify-center justify-self-center rounded-full bg-neutral-700/60 text-2xs font-bold text-neutral-300">
                    {h.round}
                  </span>
                  <TierRating rating={h.player.rating} className="text-center font-mono text-sm font-bold" />
                  <span className="truncate text-sm font-medium text-neutral-100">{h.player.name}</span>
                  <span className="text-center font-mono text-xs text-neutral-300">
                    {h.how === "free" || !mine ? "–" : mine.passed ? "pass" : `$${mine.amount}`}
                  </span>
                  <span
                    className={`truncate text-right text-xs ${won ? "font-semibold text-green-400" : h.winner === null ? "text-yellow-500" : "text-neutral-300"}`}
                  >
                    <IconText
                      text={
                        h.how === "requeued"
                          ? "↩ Back of the line"
                          : `${winnerName(h.winner!)} · ${h.how === "free" ? "free" : `$${h.amountPaid}`}`
                      }
                    />
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
