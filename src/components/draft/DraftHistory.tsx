"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon, { IconText } from "@/components/ui/Icon";
import { useState } from "react";
import type { DraftState, HistoryEntry } from "@/domain/draft/draft";
import TierRating from "@/components/ui/TierRating";
import { playerLine } from "@/domain/types";

interface DraftHistoryProps {
  history: HistoryEntry[];
  /** Start expanded (the live history under the draft board). */
  defaultOpen?: boolean;
  /** Latest pick at the top (while the draft is still going). */
  newestFirst?: boolean;
  /** Who the other side is; "CPU" unless this is a head-to-head match. */
  opponent?: string;
  /** Name for the player's side ("You" by default; the owner's name on someone else's saved game). */
  self?: string;
  /** Package Deal's pairs: a pair's row shows both players' ratings, not their average. */
  packages?: DraftState["packages"];
  /** Snake Draft: picks, not bids (the side that picked him, no money). */
  picks?: boolean;
}

function BidBadge({ amount, passed, dropped }: { amount?: number; passed?: boolean; dropped?: number }) {
  if (dropped !== undefined)
    return (
      <span
        title={`Listed $${dropped}, but couldn't afford it by then`}
        className="rounded-full bg-red-900/40 px-1.5 py-0.5 text-xs text-red-400 line-through"
      >
        ${dropped}
      </span>
    );
  if (passed)
    return <span className="rounded-full bg-neutral-700/60 px-1.5 py-0.5 text-xs text-neutral-400">pass</span>;
  if (amount === 0)
    return <span className="rounded-full bg-neutral-700/60 px-1.5 py-0.5 text-xs text-neutral-300">$0</span>;
  return (
    <span className="font-money rounded-full bg-brand-900/40 px-1.5 py-0.5 text-xs font-semibold text-brand-300">
      ${amount}
    </span>
  );
}

/** Snake Draft: the side that picked him. */
function PickBadge() {
  return <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-xs font-semibold text-amber-300">Pick</span>;
}

/** Snake Draft's result column: whose pick he was. */
function pickOutcome(entry: HistoryEntry, opp: string, self: string): { short: string; long: string; cls: string } {
  const mine = entry.winner === "user";
  return {
    short: mine ? "✓" : "✗",
    long: mine ? `✓ ${self === "You" ? "Yours" : `${self}'s`}` : `✗ ${opp}'s`,
    cls: `font-semibold ${mine ? "text-green-400" : "text-red-400"}`,
  };
}

function outcome(entry: HistoryEntry, opp: string, self: string): { short: string; long: string; cls: string } {
  if (entry.autoAwarded) {
    const receiver = entry.winner === "user" ? self : opp;
    return {
      short: "Free",
      long: `Free → ${receiver}`,
      cls: entry.winner === "user" ? "text-green-400/70" : "text-neutral-500",
    };
  }
  if (entry.coinFlip && entry.winner) {
    const won = entry.winner === "user";
    return {
      short: "🪙",
      long: `🪙 Flip → ${won ? self : opp}`,
      cls: `font-semibold ${won ? "text-green-400" : "text-red-400"}`,
    };
  }
  // Mulligan: this sale was called off and he went straight back up (his next row is the real sale).
  if (entry.mulliganed) {
    const mine = entry.mulliganed.by === "user";
    return {
      short: "↺",
      long: `↺ ${mine ? self : opp} mulligan`,
      cls: "font-semibold text-sky-400",
    };
  }
  // Steal: the side that lost him took him afterwards, so he ended up with them.
  if (entry.stolen) {
    const mine = entry.stolen.by === "user";
    return {
      short: "✋",
      long: `✋ Stolen → ${mine ? self : opp}`,
      cls: `font-semibold ${mine ? "text-green-400" : "text-red-400"}`,
    };
  }
  if (entry.tie) return { short: "↩", long: "↩ Re-queued", cls: "text-yellow-500" };
  if (entry.winner === "user")
    return {
      short: "✓",
      long: `✓ ${self === "You" ? "You win" : `${self} wins`}`,
      cls: "font-semibold text-green-400",
    };
  if (entry.winner === "cpu") return { short: "✗", long: `✗ ${opp} wins`, cls: "font-semibold text-red-400" };
  return { short: "—", long: "—", cls: "text-neutral-500" };
}

// Fixed columns so every row lines up like a table:
// # · rating · player · your bid · vs · their bid · result
const GRID =
  "grid grid-cols-[1.5rem_1.75rem_minmax(0,1fr)_2.75rem_2.75rem_2rem] items-center gap-1.5 sm:grid-cols-[1.75rem_2rem_minmax(0,1fr)_3.25rem_1.25rem_3.25rem_7.5rem] sm:gap-2";

export default function DraftHistory({
  history,
  opponent = "CPU",
  self = "You",
  defaultOpen = false,
  newestFirst = false,
  packages,
  picks = false,
}: DraftHistoryProps) {
  const [open, setOpen] = useState(defaultOpen);
  const rows = newestFirst ? [...history].reverse() : history;

  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-2xl px-5 py-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
        aria-expanded={open}
      >
        <Eyebrow as="span" size="lg" className="text-brand-400">
          Draft History
        </Eyebrow>
        <span className="text-neutral-500">
          <Icon name={open ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </span>
      </button>
      {open && (
        <div className="border-t border-neutral-800 px-2 py-3 sm:px-4">
          <div
            className={`${GRID} px-2 pb-1.5 font-tablehead text-3xs font-bold uppercase tracking-wider text-neutral-600 sm:px-3`}
          >
            <span className="text-center">#</span>
            <span className="text-center">Ovr</span>
            <span>Player</span>
            <span className="truncate text-center">{self}</span>
            <span className="hidden sm:block" />
            <span className="truncate text-center">{opponent}</span>
            <span className="text-right">
              <span className="sm:hidden">Res</span>
              <span className="hidden sm:inline">Result</span>
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            {rows.map((entry, i) => {
              const base = picks ? pickOutcome(entry, opponent, self) : outcome(entry, opponent, self);
              // Franchise Tag: a tagged sale says which way the price went.
              const tag = entry.tagged
                ? entry.tagged.price < entry.tagged.bid
                  ? " 🏷½"
                  : entry.tagged.price > entry.tagged.bid
                    ? " 🏷×2"
                    : " 🏷"
                : "";
              // Pick Auction: a tied round the edge decided.
              const edge = entry.pickTie ? " ·edge" : "";
              const o = { ...base, short: base.short + tag, long: base.long + tag + edge };
              return (
                <div
                  key={i}
                  className={`${GRID} rounded-xl px-2 py-2 sm:px-3 ${
                    entry.autoAwarded
                      ? "bg-neutral-800/30"
                      : entry.winner === "user"
                        ? "border border-green-900/30 bg-green-950/20"
                        : entry.winner === "cpu"
                          ? "border border-red-900/30 bg-red-950/20"
                          : entry.tie
                            ? "border border-yellow-900/30 bg-yellow-950/20"
                            : "bg-neutral-800/30"
                  }`}
                >
                  <span className="flex h-6 w-6 items-center justify-center justify-self-center rounded-full bg-neutral-700/60 text-2xs font-bold text-neutral-300">
                    {entry.round}
                  </span>
                  {packages?.[entry.player.id] ? (
                    <span className="flex flex-col items-center leading-tight">
                      {packages[entry.player.id].map((p) => (
                        <TierRating key={p.id} rating={p.rating} className="font-rating text-xs font-bold" />
                      ))}
                    </span>
                  ) : (
                    <TierRating rating={entry.player.rating} className="text-center font-rating text-sm font-bold" />
                  )}
                  <span className="min-w-0 leading-tight">
                    <span className="font-player block truncate text-sm font-medium text-neutral-100">
                      {entry.player.name}
                    </span>
                    <span className="block truncate text-2xs text-neutral-500">
                      {packages?.[entry.player.id]
                        ? packages[entry.player.id].map(playerLine).join(" + ")
                        : playerLine(entry.player)}
                    </span>
                  </span>
                  <span className="flex justify-center">
                    {entry.autoAwarded || (picks && entry.winner !== "user") ? (
                      <span className="text-xs text-neutral-600">–</span>
                    ) : picks ? (
                      <PickBadge />
                    ) : (
                      <BidBadge amount={entry.userBid} passed={entry.userPassed} dropped={entry.userDropped} />
                    )}
                  </span>
                  <span className="hidden text-center text-xs text-neutral-600 sm:block">vs</span>
                  <span className="flex justify-center">
                    {entry.autoAwarded || (picks && entry.winner !== "cpu") ? (
                      <span className="text-xs text-neutral-600">–</span>
                    ) : picks ? (
                      <PickBadge />
                    ) : (
                      <BidBadge amount={entry.cpuBid} passed={entry.cpuPassed} dropped={entry.cpuDropped} />
                    )}
                  </span>
                  <span className={`text-right text-xs ${o.cls}`}>
                    <IconText className="sm:hidden" text={o.short} />
                    <IconText className="hidden sm:inline" text={o.long} />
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
