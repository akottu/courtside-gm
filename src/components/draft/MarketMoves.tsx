"use client";

import { useState } from "react";
import Icon from "@/components/ui/Icon";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import { tierBorder, tierText } from "@/components/ui/tierStyle";
import type { DraftState } from "@/domain/draft/draft";
import { eraLabel, jerseyNumber, type Player } from "@/domain/types";

const ROW_FILL = "linear-gradient(to right, #171717, #0a0a0a)";

// Fixed columns so the rows line up like a table: player · open · total · last sale · now.
const COLS = "grid grid-cols-[minmax(0,1fr)_1.75rem_2rem_2rem_2rem] items-center gap-1.5 sm:gap-2.5";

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
 * Stock Market's moves, in a dropdown like the draft history: every player on
 * the board with his opening rating, how far he's moved since the open, how
 * far he moved after the last sale, and his rating now (at the closing bell,
 * his closing rating). During the draft each row also says whose he is (or
 * that he's still to come) and which way his arrow points.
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
          <div
            className={`${COLS} px-3 pb-1.5 text-3xs font-bold uppercase tracking-wider text-neutral-600`}
            aria-hidden
          >
            <span>Player</span>
            <span className="text-right">Open</span>
            <span className="text-right">Total</span>
            <span className="text-right">Last</span>
            <span className="text-right">{closed ? "Close" : "Now"}</span>
          </div>
          <ul className="flex flex-col gap-1.5">
            {rows.map((p) => {
              const opened = m.open[p.id] ?? p.rating;
              const border = tierBorder(p.rating, ROW_FILL);
              const now = tierText(p.rating, false);
              const whose = owner(p);
              const up = m.trend[p.id] === 1;
              return (
                <li
                  key={p.id}
                  className={`${COLS} rounded-xl border-2 bg-gradient-to-r from-neutral-900 to-neutral-950 px-1.5 py-1.5 ${border.className}`}
                  style={border.style}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <PlayerSilhouette
                      teams={p.teams}
                      number={jerseyNumber(p)}
                      name={p.name}
                      className="h-8 w-8 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold leading-tight text-white">{p.name}</p>
                      <p className="truncate text-3xs leading-tight text-neutral-500">
                        {p.positions.join("/")} &middot; {eraLabel(p)}
                        {whose && <span className="font-semibold text-neutral-300"> &middot; {whose}</span>}
                        {!closed && (
                          <span className={up ? "text-emerald-400" : "text-red-400"}>
                            {" "}
                            &middot; <Icon name={up ? "trending_up" : "trending_down"} />
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="text-right font-mono text-2xs text-neutral-400">{opened}</span>
                  <Move delta={p.rating - opened} />
                  <Move delta={lastMove(p.id)} />
                  <span
                    className={`text-right text-[13px] font-extrabold sm:text-sm ${now.className}`}
                    style={now.style}
                  >
                    {p.rating}
                  </span>
                </li>
              );
            })}
          </ul>
          {!closed && (
            <p className="px-3 pt-2 text-3xs text-neutral-600">
              Last: his move after the last sale. The arrow is the way his next move should go.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
