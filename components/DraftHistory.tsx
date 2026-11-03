"use client";

import { useState } from "react";
import type { HistoryEntry } from "@/lib/draft";

interface DraftHistoryProps {
  history: HistoryEntry[];
}

function describe(entry: HistoryEntry): string {
  if (entry.autoAwarded) {
    const fullSide = entry.winner === "user" ? "CPU's" : "Your";
    const receiver = entry.winner === "user" ? "You receive" : "CPU receives";
    return `Round ${entry.round}: ${entry.player.name} — ${fullSide} roster is full → ${receiver} them for free`;
  }

  const userPart = entry.userPassed ? "You passed" : `You bid $${entry.userBid}`;
  const cpuPart = entry.cpuPassed ? "CPU passed" : `CPU bid $${entry.cpuBid}`;

  let outcome: string;
  if (entry.coinFlip && entry.winner) {
    outcome = entry.winner === "user" ? "TIE → COIN FLIP → YOU WIN" : "TIE → COIN FLIP → CPU WINS";
  } else if (entry.tie) {
    outcome = "TIE (back to queue)";
  } else if (entry.winner === "user") {
    outcome = "YOU WIN";
  } else if (entry.winner === "cpu") {
    outcome = "CPU WINS";
  } else {
    outcome = "—";
  }

  return `Round ${entry.round}: ${entry.player.name} — ${userPart}, ${cpuPart} → ${outcome}`;
}

export default function DraftHistory({ history }: DraftHistoryProps) {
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
              {describe(entry)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
