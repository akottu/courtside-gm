"use client";

import { useState } from "react";
import type { HistoryEntry } from "@/lib/draft";
import { getTier } from "@/lib/tiers";

interface DraftHistoryProps {
  history: HistoryEntry[];
  /** Who the other side is; "CPU" unless this is a head-to-head match. */
  opponent?: string;
}

function BidBadge({ amount, passed, dropped }: { amount?: number; passed?: boolean; dropped?: number }) {
  if (dropped !== undefined)
    return <span className="rounded-full bg-red-900/40 px-2 py-0.5 text-xs text-red-400">dropped ${dropped}</span>;
  if (passed) return <span className="rounded-full bg-neutral-700/60 px-2 py-0.5 text-xs text-neutral-400">pass</span>;
  if (amount === 0)
    return <span className="rounded-full bg-neutral-700/60 px-2 py-0.5 text-xs text-neutral-300">$0</span>;
  return (
    <span className="rounded-full bg-amber-900/40 px-2 py-0.5 text-xs font-semibold text-amber-300">${amount}</span>
  );
}

function OutcomeBadge({ entry, opp }: { entry: HistoryEntry; opp: string }) {
  if (entry.autoAwarded) {
    const receiver = entry.winner === "user" ? "You" : opp;
    return <span className="text-xs text-neutral-500">Free → {receiver}</span>;
  }
  if (entry.coinFlip && entry.winner) {
    const won = entry.winner === "user";
    return (
      <span className={`text-xs font-semibold ${won ? "text-green-400" : "text-red-400"}`}>
        🪙 Coin flip → {won ? "You" : opp}
      </span>
    );
  }
  if (entry.tie) return <span className="text-xs text-yellow-500">Tie → re-queue</span>;
  if (entry.winner === "user") return <span className="text-xs font-semibold text-green-400">✓ You win</span>;
  if (entry.winner === "cpu")
    return <span className="text-xs font-semibold text-red-400">✗ {opp} wins</span>;
  return <span className="text-xs text-neutral-500">—</span>;
}

export default function DraftHistory({ history, opponent = "CPU" }: DraftHistoryProps) {
  const [open, setOpen] = useState(false);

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
            {history.map((entry, i) => (
              <div
                key={i}
                className={`flex items-center gap-3 rounded-xl px-4 py-2.5 ${
                  entry.autoAwarded
                    ? "bg-neutral-800/30"
                    : entry.winner === "user"
                      ? "bg-green-950/20 border border-green-900/30"
                      : entry.winner === "cpu"
                        ? "bg-red-950/20 border border-red-900/30"
                        : entry.tie
                          ? "bg-yellow-950/20 border border-yellow-900/30"
                          : "bg-neutral-800/30"
                }`}
              >
                {/* Round number */}
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-700/60 text-xs font-bold text-neutral-300">
                  {entry.round}
                </span>

                {/* Player name + rating */}
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-100">
                  {entry.player.name}
                  <span className="ml-1.5 text-xs font-bold" style={{ color: getTier(entry.player.rating).color }}>
                    {entry.player.rating}
                  </span>
                </span>

                {/* Bids — only show for non-auto-awarded */}
                {!entry.autoAwarded && (
                  <div className="flex items-center gap-2">
                    <BidBadge
                      amount={entry.userBid}
                      passed={entry.userPassed}
                      dropped={entry.userDropped}
                    />
                    <span className="text-xs text-neutral-600">vs</span>
                    <BidBadge
                      amount={entry.cpuBid}
                      passed={entry.cpuPassed}
                      dropped={entry.cpuDropped}
                    />
                  </div>
                )}

                {/* Outcome */}
                <OutcomeBadge entry={entry} opp={opponent} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
