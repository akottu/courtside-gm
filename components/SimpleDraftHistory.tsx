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
  userPassed?: boolean;
  cpuPassed?: boolean;
  requeued?: boolean;
  tie?: boolean;
}

interface SimpleDraftHistoryProps {
  history: SimpleHistoryEntry[];
}

function BidBadge({ amount, passed, isWinner }: { amount: number; passed?: boolean; isWinner: boolean }) {
  if (passed) {
    return <span className="rounded-full bg-neutral-700/60 px-2 py-0.5 text-xs text-neutral-400">pass</span>;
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
              const isFree = !entry.requeued && entry.paid === 0 && entry.userBid === 0 && entry.cpuBid === 0 && !entry.userPassed && !entry.cpuPassed;
              return (
                <div
                  key={i}
                  className={`flex items-center gap-3 rounded-xl px-4 py-2.5 ${
                    entry.requeued
                      ? "border border-amber-900/20 bg-amber-950/10"
                      : isFree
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
                      <BidBadge amount={entry.userBid} passed={entry.userPassed} isWinner={!entry.requeued && entry.winner === "user"} />
                      <span className="text-xs text-neutral-600">vs</span>
                      <BidBadge amount={entry.cpuBid} passed={entry.cpuPassed} isWinner={!entry.requeued && entry.winner === "cpu"} />
                    </div>
                  )}

                  {/* Outcome */}
                  {entry.requeued ? (
                    <span className="text-xs font-semibold text-amber-400">↩ Re-queued</span>
                  ) : isFree ? (
                    <span className="text-xs text-neutral-500">Free → {entry.winner === "user" ? "You" : "CPU"}</span>
                  ) : entry.winner === "user" ? (
                    <span className="text-xs font-semibold text-green-400">✓ You{entry.tie ? " 🪙" : ""}</span>
                  ) : (
                    <span className="text-xs font-semibold text-red-400">✗ CPU{entry.tie ? " 🪙" : ""}</span>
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
