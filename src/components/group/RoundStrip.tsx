"use client";

import { useState, type ReactNode } from "react";

/** One round's box: what it shows, its colors, and what tapping it does (nothing when disabled). */
export interface StripRound {
  round: number;
  content: ReactNode;
  className: string;
  title: string;
  disabled: boolean;
  pressed?: boolean;
  onClick?: () => void;
}

/** Boxes in a row: past five rounds, the last four show and the first box opens the rest. */
const PER_ROW = 5;
const RECENT = PER_ROW - 1;

/**
 * A GM's power round by round (The Cut), each box labeled with its round. Five or fewer rounds all show; past
 * that, the last four do, after a box that opens the earlier ones ("R1–6 ▸"), and open, every round wraps five
 * to a row behind a "Less ▴" box. The recent rounds are the ones that decide who's cut next.
 */
export default function RoundStrip({ rounds }: { rounds: StripRound[] }) {
  const [open, setOpen] = useState(false);
  const folds = rounds.length > PER_ROW;
  const earlier = rounds.length - RECENT;
  const shown = folds && !open ? rounds.slice(-RECENT) : rounds;
  return (
    <div aria-label="Power by round" className="grid grid-cols-5 gap-1.5">
      {folds && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex h-[38px] items-center justify-center rounded-lg bg-neutral-800 text-xs font-bold text-neutral-300 hover:bg-neutral-700"
        >
          {open ? "Less ▴" : earlier === 1 ? "R1 ▸" : `R1–${earlier} ▸`}
        </button>
      )}
      {shown.map((r) => (
        <button
          key={r.round}
          type="button"
          disabled={r.disabled}
          aria-pressed={r.disabled ? undefined : r.pressed}
          aria-label={`Round ${r.round}`}
          onClick={r.onClick}
          title={r.title}
          className={`flex h-[38px] min-w-0 flex-col items-center justify-center rounded-lg font-num tabular-nums ${r.className}`}
        >
          <span className="font-tablehead text-[9px] font-bold uppercase leading-none text-neutral-500">
            R{r.round}
          </span>
          <span className="mt-0.5 text-xs font-bold leading-none">{r.content}</span>
        </button>
      ))}
    </div>
  );
}
