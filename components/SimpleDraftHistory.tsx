"use client";

import { useState } from "react";
import { getTier } from "@/lib/tiers";
import type { Player, Side } from "@/lib/types";

interface SimpleHistoryEntry {
  player: Player;
  userBid: number;
  cpuBid: number;
  winner: Side;
  paid: number;
}

interface SimpleDraftHistoryProps {
  history: SimpleHistoryEntry[];
}

function BidBadge({ amount, isWinner }: { amount: number; isWinner: boolean }) {
  if (amount === 0 && !isWinner) {
    return <span className="rounded-full bg-neutral-700/60 px-2 py-0.5 text-xs text-neutral-400">pass</span>;
  }
  if (amount === 0) {
    return <span className="rounded-full bg-neutral-700/60 px-2 py-0.5 text-xs text-neutral-300">$0</span>;
  }
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
      isWinner ? "bg-amber-900/40 text-amber-300" : "bg-neutral-700/40 text-neutral-400"
    }`}>
      ${amount}
    </span>
  );
}

/**
 * A styled draft history for the alternative game modes (Blacktop, Gauntlet, etc.)
 * that use a simpler history format than the standard draft.
 */
export default function SimpleDraftHistory({ history }: SimpleDraftHistoryProps) {
  const [open, setOpen] = useState(false);

  if (history.length === 0) return null;

  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-5 py-4 text-left"
        aria-expanded={open}
      >
        <span className="text-sm font-bold uppercase tracking-widest text-amber-400">Draft History</span>
        <span className="text-neutral-500">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="border-t border-neutral-800 px-4 py-3">
          <div className="flex flex-col gap-2">
            {history.map((entry, i) => {
              const tier = getTier(entry.player.rating);
              const isFree = entry.paid === 0 && entry.userBid === 0 && entry.cpuBid === 0;
              return (
                <div
                  key={i}
                  className={`flex items-center gap-3 rounded-xl px-4 py-2.5 ${
                    isFree
                      ? "bg-neutral-800/30"
                      : entry.winner === "user"
                        ? "border border-green-900/30 bg-green-950/20"
                        : "border border-red-900/30 bg-red-950/20"
                  }`}
                >
                  {/* Round number */}
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-700/60 text-xs font-bold text-neutral-300">
                    {i + 1}
                  </span>

                  {/* Player name + rating */}
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-100">
                    {entry.player.name}
                    <span className="ml-1.5 text-xs font-bold" style={{ color: tier.color }}>
                      {entry.player.rating}
                    </span>
                  </span>

                  {/* Bids */}
                  {!isFree && (
                    <div className="flex items-center gap-2">
                      <BidBadge amount={entry.userBid} isWinner={entry.winner === "user"} />
                      <span className="text-xs text-neutral-600">vs</span>
                      <BidBadge amount={entry.cpuBid} isWinner={entry.winner === "cpu"} />
                    </div>
                  )}

                  {/* Outcome */}
                  {isFree ? (
                    <span className="text-xs text-neutral-500">Free → {entry.winner === "user" ? "You" : "CPU"}</span>
                  ) : entry.winner === "user" ? (
                    <span className="text-xs font-semibold text-green-400">✓ You win</span>
                  ) : (
                    <span className="text-xs font-semibold text-red-400">✗ CPU wins</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
