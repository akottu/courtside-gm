"use client";

import { useState } from "react";
import Icon from "@/components/ui/Icon";
import TierRating from "@/components/ui/TierRating";
import type { DraftState } from "@/domain/draft/draft";
import type { Player } from "@/domain/types";

// Fixed columns so the rows line up like a table: player · whose · open · total · last sale · now · arrow.
const COLS =
  "grid grid-cols-[minmax(0,1fr)_2.25rem_1.75rem_1.75rem_1.75rem_1.75rem_0.875rem] items-center gap-1 sm:grid-cols-[minmax(0,1fr)_3rem_2.25rem_2.25rem_2.25rem_2.25rem_1rem] sm:gap-2.5";

/** A move as "+3", "−2" or "±0" (or "–" for no move at all), with its color. */
function Move({ delta, none = "–" }: { delta: number | null; none?: string }) {
  if (delta === null) return <span className="text-right font-mono text-2xs text-neutral-700">{none}</span>;
  const cls = delta > 0 ? "text-emerald-400" : delta < 0 ? "text-red-400" : "text-neutral-500";
  return (
    <span className={`text-right font-mono text-2xs font-bold ${cls}`}>
      {delta > 0 ? `+${delta}` : delta < 0 ? `−${-delta}` : "±0"}
    </span>
  );
}

/**
 * Stock Market's board, in a dropdown like the draft history: every player,
 * sold or not, with whose he is, his opening rating, how far he's moved since
 * the open, how far he moved after the last sale, and his rating now (at the
 * closing bell, his close). During the draft, his arrow too. Not the order
 * players come up in.
 */
export default function MarketMoves({
  draft,
  opponent = "CPU",
  defaultOpen = true,
}: {
  draft: DraftState;
  opponent?: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const m = draft.market;
  if (!m) return null;
  const closed = draft.phase === "done";
  const lastSale = m.ticks.length > 0 ? m.ticks[m.ticks.length - 1].sale : null;
  const lastMove = (id: number): number | null => {
    const t = m.ticks.filter((x) => x.sale === lastSale && x.playerId === id);
    return t.length > 0 ? t.reduce((sum, x) => sum + x.delta, 0) : null;
  };
  const owner = (p: Player): string => {
    if (draft.userRoster.some((e) => e?.player.id === p.id)) return "You";
    if (draft.cpuRoster.some((e) => e?.player.id === p.id)) return opponent;
    return "";
  };
  const rows = [...draft.pool].sort((a, b) => b.rating - a.rating);
  const movers = rows.filter((p) => p.rating !== m.open[p.id]).length;

  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-2xl px-5 py-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
        aria-expanded={open}
      >
        <span className="text-sm font-bold uppercase tracking-widest text-brand-400">
          <Icon name="trending_up" /> {closed ? "Closing bell" : "Market"}
        </span>
        <span className="flex items-center gap-2 text-2xs text-neutral-500">
          {m.ticks.length === 0 ? "No moves yet" : `${movers} moved`}
          <Icon name={open ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </span>
      </button>
      {open && (
        <div className="border-t border-neutral-800 px-2 py-3 sm:px-4">
          <div className={`${COLS} px-1.5 pb-1.5 text-4xs font-bold uppercase text-neutral-600`} aria-hidden>
            <span>Player</span>
            <span>Team</span>
            <span className="text-right">Open</span>
            <span className="text-right">Move</span>
            <span className="text-right">Last</span>
            <span className="text-right">{closed ? "Close" : "Now"}</span>
            <span />
          </div>
          <ul className="flex flex-col">
            {rows.map((p) => {
              const opened = m.open[p.id] ?? p.rating;
              const whose = owner(p);
              const up = m.trend[p.id] === 1;
              const onBlock = !closed && draft.phase === "bidding" && p.id === draft.currentPlayer?.id;
              return (
                <li
                  key={p.id}
                  className={`${COLS} rounded-lg px-1.5 py-1.5 text-xs ${onBlock ? "bg-brand-500/10" : ""}`}
                >
                  <span className="min-w-0 truncate text-neutral-200">
                    {p.name} <span className="text-3xs text-neutral-500">{p.positions.join("/")}</span>
                  </span>
                  <span
                    className={`truncate text-3xs font-bold ${
                      whose === "You" ? "text-brand-400" : whose ? "text-neutral-300" : "text-neutral-700"
                    }`}
                  >
                    {whose || (onBlock ? "Up" : "–")}
                  </span>
                  <span className="text-right font-mono text-2xs text-neutral-400">{opened}</span>
                  <Move delta={p.rating - opened} />
                  <Move delta={lastMove(p.id)} />
                  <TierRating rating={p.rating} className="text-right font-mono text-xs font-bold" />
                  {closed ? (
                    <span />
                  ) : (
                    <Icon
                      name={up ? "trending_up" : "trending_down"}
                      className={up ? "text-emerald-400" : "text-red-400"}
                      title={up ? "Trending up" : "Trending down"}
                    />
                  )}
                </li>
              );
            })}
          </ul>
          {!closed && (
            <p className="px-3 pt-2 text-3xs text-neutral-600">
              Order hidden. Last: his move after the last sale. The arrow: the way his next move should go.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
