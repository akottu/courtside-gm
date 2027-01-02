"use client";

import { trackDraftStarted } from "@/data/track";
import { useState } from "react";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import type { SealedBid } from "@/domain/pvp/pvp";
import TierRating from "@/components/ui/TierRating";
import { playerLine, STARTING_BUDGET, type Player, jerseyNumber } from "@/domain/types";
import { kitSeason } from "@/domain/players/jerseyEras";

type Line = { passed: boolean; amount: number };

interface SealedListFormProps {
  pool: Player[];
  opponent: string;
  busy: boolean;
  /** Set once submitted: the form shows this read-only. */
  submitted: SealedBid[] | null;
  onSubmit: (list: SealedBid[]) => void;
  /** How ties are settled, in one sentence; defaults to the 1v1 rule. */
  tieRule?: string;
  /** Prefill with previous bids (for re-editing an existing submission). */
  initialBids?: SealedBid[] | null;
  /** Your starting budget (the mode's, or Deficit's short one). */
  budget?: number;
  /** Players you need (the mode's roster size). */
  rosterSize?: number;
  /** Second Price: the winner pays the other bid, not their own. */
  secondPrice?: boolean;
  /** Read the Room: the median bid wins, not the highest. */
  median?: boolean;
}

/**
 * The sealed-list turn: a bid or pass on every player in the pool, in the
 * order they'll come up. Listing more than the budget in total is allowed (backup
 * bids); once a player comes up that you can no longer afford, that bid is
 * dropped. The list is all one turn, so the draft resolves as soon as the
 * other side's list is in.
 */
export default function SealedListForm({
  pool,
  opponent,
  busy,
  submitted,
  onSubmit,
  tieRule = "Ties go to the back of the line, then a coin flip.",
  initialBids,
  budget = STARTING_BUDGET,
  rosterSize = 5,
  secondPrice = false,
  median = false,
}: SealedListFormProps) {
  const [lines, setLines] = useState<Record<number, Line>>(() => {
    if (initialBids && initialBids.length > 0) {
      const map: Record<number, Line> = {};
      for (const p of pool) {
        const prev = initialBids.find((b) => b.player_id === p.id);
        map[p.id] = prev ? { passed: prev.passed, amount: prev.amount } : { passed: false, amount: 0 };
      }
      return map;
    }
    return Object.fromEntries(pool.map((p) => [p.id, { passed: false, amount: 0 }]));
  });
  const [confirming, setConfirming] = useState(false);
  const locked = submitted !== null;
  const lineFor = (id: number): Line => {
    if (submitted) {
      const b = submitted.find((x) => x.player_id === id);
      return { passed: b?.passed ?? true, amount: b?.amount ?? 0 };
    }
    return lines[id];
  };
  const set = (id: number, next: Partial<Line>) => {
    setConfirming(false);
    setLines((prev) => ({ ...prev, [id]: { ...prev[id], ...next } }));
  };

  const total = pool.reduce((t, p) => t + (lineFor(p.id).passed ? 0 : lineFor(p.id).amount), 0);
  const bidCount = pool.filter((p) => !lineFor(p.id).passed).length;
  const over = total > budget;

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="rounded-xl border border-line bg-panel/60 px-4 py-3 text-xs leading-relaxed text-ink-muted">
        {locked ? (
          <>
            <span className="font-semibold text-accent-soft">Your list is locked in.</span> The draft plays out the
            moment {opponent} {opponent.startsWith("everyone") ? "has submitted" : "submits theirs"}.
          </>
        ) : (
          <>
            Bid on every player at once. They come up <span className="font-semibold text-ink-soft">top to bottom</span>
            ;{" "}
            {median ? (
              <>
                the <span className="font-semibold text-ink-soft">median</span> bid wins (the lower middle one on an
                even count) and pays it.
              </>
            ) : (
              <>higher bid wins and pays {secondPrice ? "the other bid" : "their bid"}.</>
            )}{" "}
            If a player comes up and you can&rsquo;t afford what you listed, that bid is dropped. {tieRule} You need{" "}
            {rosterSize} players and have ${budget}.
          </>
        )}
      </div>

      <ol className="flex flex-col gap-1.5">
        {pool.map((p, i) => {
          const line = lineFor(p.id);
          return (
            <li
              key={p.id}
              className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-3 py-2 ${
                line.passed ? "border-line-faint bg-panel-deep opacity-60" : "border-line bg-panel/50"
              }`}
            >
              <span className="w-5 shrink-0 text-center font-num text-xs font-bold text-ink-dim">{i + 1}</span>
              <PlayerSilhouette
                teams={p.teams}
                season={kitSeason(p)}
                number={jerseyNumber(p)}
                name={p.name}
                className="h-9 w-9"
              />
              <span className="min-w-[9rem] flex-1">
                <span className="font-player block truncate text-sm font-bold text-ink">{p.name}</span>
                <span className="block truncate text-2xs text-ink-faint">{playerLine(p)}</span>
              </span>
              <TierRating rating={p.rating} className="shrink-0 text-xs font-bold" />
              {locked ? (
                <span className="w-16 shrink-0 text-right font-money text-sm font-bold text-accent">
                  {line.passed ? "Pass" : `$${line.amount}`}
                </span>
              ) : (
                <span className="ml-auto flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Lower bid on ${p.name}`}
                    disabled={line.passed || line.amount <= 0}
                    onClick={() => set(p.id, { amount: line.amount - 1 })}
                    className="h-8 w-8 rounded-lg border border-line text-ink-muted transition hover:border-line-bold disabled:opacity-30"
                  >
                    &minus;
                  </button>
                  <input
                    inputMode="numeric"
                    aria-label={`Bid on ${p.name}`}
                    value={line.passed ? "" : String(line.amount)}
                    placeholder="—"
                    disabled={line.passed}
                    onChange={(e) => {
                      const n = Number(e.target.value.replace(/[^0-9]/g, "") || "0");
                      set(p.id, { amount: Math.min(budget, n) });
                    }}
                    className="h-8 w-11 rounded-lg border border-line bg-panel-deep text-center font-money text-[16px] font-bold text-ink focus:border-accent-line focus:outline-none disabled:text-ink-off"
                  />
                  <button
                    type="button"
                    aria-label={`Raise bid on ${p.name}`}
                    disabled={line.passed || line.amount >= budget}
                    onClick={() => set(p.id, { amount: line.amount + 1 })}
                    className="h-8 w-8 rounded-lg border border-line text-ink-muted transition hover:border-line-bold disabled:opacity-30"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => set(p.id, { passed: !line.passed })}
                    className={`ml-1 h-8 w-12 rounded-lg border text-2xs font-bold uppercase transition ${
                      line.passed
                        ? "border-line-bold bg-panel-raised text-ink-soft"
                        : "border-line text-ink-faint hover:text-ink-body"
                    }`}
                  >
                    Pass
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>

      <div className="sticky bottom-0 -mx-1 flex flex-col gap-2 rounded-xl border border-line bg-background/95 px-4 py-3 backdrop-blur">
        <p className="text-center text-xs text-ink-muted">
          Listed <span className={`font-money font-bold ${over ? "text-accent" : "text-ink"}`}>${total}</span> across{" "}
          {bidCount} {bidCount === 1 ? "player" : "players"}
          {over && ` · more than $${budget}, so later bids may be dropped`}
        </p>
        {!locked &&
          (confirming ? (
            <div className="flex gap-2">
              <button
                onClick={() => setConfirming(false)}
                className="flex-1 rounded-xl border border-line-strong bg-panel-raised py-2.5 text-sm font-bold text-ink-body"
              >
                Keep editing
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  trackDraftStarted();
                  onSubmit(
                    pool.map((p) => ({
                      player_id: p.id,
                      passed: lines[p.id].passed,
                      amount: lines[p.id].passed ? 0 : lines[p.id].amount,
                    })),
                  );
                }}
                className="flex-[2] rounded-xl bg-accent-fill py-2.5 text-sm font-bold text-black transition hover:bg-accent-fill-bright disabled:opacity-50"
              >
                {busy ? "Locking in…" : "Yes, lock it in"}
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirming(true)}
              className="rounded-xl bg-accent-fill py-2.5 text-sm font-bold text-black transition hover:bg-accent-fill-bright"
            >
              Lock in my list
            </button>
          ))}
      </div>
    </div>
  );
}
