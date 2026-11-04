"use client";

import { useState } from "react";
import type { HistoryEntry } from "@/lib/draft";

interface DraftHistoryProps {
  history: HistoryEntry[];
  /** Who the other side is; "CPU" unless this is a head-to-head match. */
  opponent?: string;
}

function describe(entry: HistoryEntry, opp: string): string {
  if (entry.autoAwarded) {
    const fullSide = entry.winner === "user" ? `${opp}'s` : "Your";
    const receiver = entry.winner === "user" ? "You receive" : `${opp} receives`;
    return `Round ${entry.round}: ${entry.player.name} — ${fullSide} roster is full → ${receiver} them for free`;
  }

  const userPart =
    entry.userDropped !== undefined
      ? `Your $${entry.userDropped} bid dropped (couldn't afford it)`
      : entry.userPassed
        ? "You passed"
        : `You bid $${entry.userBid}`;
  const cpuPart =
    entry.cpuDropped !== undefined
      ? `${opp}'s $${entry.cpuDropped} bid dropped`
      : entry.cpuPassed
        ? `${opp} passed`
        : `${opp} bid $${entry.cpuBid}`;

  let outcome: string;
  if (entry.coinFlip && entry.winner) {
    outcome = entry.winner === "user" ? "TIE → COIN FLIP → YOU WIN" : `TIE → COIN FLIP → ${opp.toUpperCase()} WINS`;
  } else if (entry.tie) {
    outcome = "TIE (back to queue)";
  } else if (entry.winner === "user") {
    outcome = "YOU WIN";
  } else if (entry.winner === "cpu") {
    outcome = `${opp.toUpperCase()} WINS`;
  } else {
    outcome = "—";
  }

  return `Round ${entry.round}: ${entry.player.name} — ${userPart}, ${cpuPart} → ${outcome}`;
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
        <ul className="flex flex-col gap-1.5 border-t border-neutral-800 px-5 py-4">
          {history.map((entry, i) => (
            <li key={i} className="font-mono text-xs leading-relaxed text-neutral-300 sm:text-sm">
              {describe(entry, opponent)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
