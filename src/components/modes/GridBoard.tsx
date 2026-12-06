"use client";

import { ResultActions } from "@/components/draft/ModeResults";
import { useMemo, useState } from "react";
import Link from "next/link";
import CopyFallback from "@/components/ui/CopyFallback";
import { PoolMark } from "@/components/ui/TeamBadge";
import { poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import { trackShare } from "@/data/track";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { useStartingGrid } from "@/hooks/useStartingGrid";
import { GRID_SIZE, gridShare, playerDirectory, squareAnswers } from "@/domain/modes/startingGrid";
import GridPicker from "./GridPicker";
import PuzzleRatingNote from "./PuzzleRatingNote";
import { useAuth } from "@/hooks/AuthContext";

/** How many answers to show under a square at the end. */
const SHOWN_ANSWERS = 3;

/** The Starting Five Grid: pools down the side and across the top, a square for each pair. */
export default function GridBoard({ daily }: { daily: boolean }) {
  const g = useStartingGrid(daily);
  const { signInWithGoogle } = useAuth();
  const [open, setOpen] = useState<{ row: number; col: number } | null>(null);
  const [miss, setMiss] = useState<string | null>(null);
  const { copy, copied, failed } = useCopyToClipboard();
  const people = useMemo(() => new Map(playerDirectory().map((p) => [p.id, p])), []);
  if (!g.grid) return <div className="min-h-[480px]" />;
  const grid = g.grid;

  function pick(playerId: number) {
    if (!open) return;
    const ok = g.guess(open.row, open.col, playerId);
    setMiss(ok ? null : `${people.get(playerId)?.name ?? "He"} isn't in both.`);
    setOpen(null);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between rounded-2xl border border-neutral-800 bg-surface px-4 py-3 text-sm">
        <p className="text-neutral-300">
          <span className="text-2xl font-black tabular-nums text-white">{g.right}</span>/{GRID_SIZE * GRID_SIZE} filled
        </p>
        <p className="text-neutral-400">
          <span className="font-bold tabular-nums text-white">{g.left}</span> {g.left === 1 ? "guess" : "guesses"} left
        </p>
      </div>
      {miss && !g.over && <p className="text-center text-sm font-semibold text-red-400">{miss}</p>}

      <div className="grid grid-cols-[minmax(0,0.8fr)_repeat(3,minmax(0,1fr))] gap-1.5 sm:gap-2">
        <div />
        {grid.cols.map((c) => (
          <div key={c} className="flex items-end justify-center px-0.5 pb-1">
            <PoolHeading id={c} align="center" />
          </div>
        ))}
        {grid.rows.map((r, ri) => (
          <div key={r} className="contents">
            <div className="flex items-center justify-end pr-1">
              <PoolHeading id={r} align="end" />
            </div>
            {grid.cols.map((c, ci) => {
              const who = g.filled[ri]?.[ci] ?? null;
              const answers = g.over && who === null ? squareAnswers(r, c) : [];
              return (
                <button
                  key={c}
                  disabled={g.over || who !== null}
                  onClick={() => setOpen({ row: ri, col: ci })}
                  className={`flex aspect-square min-w-0 flex-col items-center justify-center gap-1 rounded-xl border-2 p-1.5 text-center transition ${
                    who !== null
                      ? "border-emerald-500/60 bg-emerald-500/10"
                      : g.over
                        ? "border-neutral-800 bg-neutral-950"
                        : "border-neutral-800 bg-surface hover:border-brand-500"
                  }`}
                >
                  {who !== null ? (
                    <span className="line-clamp-2 text-xs font-bold text-white sm:text-sm">
                      {people.get(who)?.name}
                    </span>
                  ) : g.over ? (
                    <>
                      <span className="text-3xs font-bold uppercase tracking-wider text-neutral-500">
                        {answers.length} answers
                      </span>
                      <span className="line-clamp-3 text-3xs text-neutral-400 sm:text-2xs">
                        {answers
                          .map((id) => people.get(id))
                          .filter((p) => p !== undefined)
                          .sort((a, b) => b.pools - a.pools)
                          .slice(0, SHOWN_ANSWERS)
                          .map((p) => p.name)
                          .join(", ")}
                      </span>
                    </>
                  ) : (
                    <span className="text-2xl font-light text-neutral-600">+</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {g.over ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-brand-500/40 bg-brand-tint px-5 py-5 text-center">
          <p className="text-3xl font-black text-white">
            {g.right === GRID_SIZE * GRID_SIZE ? "Perfect grid!" : `${g.right} of ${GRID_SIZE * GRID_SIZE}`}
          </p>
          {daily && (
            <PuzzleRatingNote attempt={g.rating} signedIn={g.signedIn} onSignIn={() => void signInWithGoogle()} />
          )}
          <p className="text-sm text-neutral-400">
            Open squares show how many players fit and the best known of them. Every pool&apos;s players are on{" "}
            <Link href="/pools" className="font-semibold text-neutral-200 underline">
              Player pools
            </Link>
            .
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              onClick={() => {
                trackShare("score");
                void copy(gridShare(g.filled, daily ? g.day : null));
              }}
              className="min-h-11 rounded-xl bg-brand-500 px-4 text-sm font-extrabold text-neutral-950 hover:bg-brand-400"
            >
              {copied ? "Copied!" : "Share my grid"}
            </button>
            {daily ? (
              <Link
                href="/grid?practice=1"
                className="flex min-h-11 items-center rounded-xl border border-neutral-700 px-4 text-sm font-bold text-neutral-200 hover:bg-white/5"
              >
                Practice grid
              </Link>
            ) : (
              <button
                onClick={g.newPractice}
                className="min-h-11 rounded-xl border border-neutral-700 px-4 text-sm font-bold text-neutral-200 hover:bg-white/5"
              >
                New grid
              </button>
            )}
          </div>
          <div className="w-full max-w-sm">
            <ResultActions origin="home" mode="starting-grid" />
          </div>
          {failed && <CopyFallback text={failed} />}
        </div>
      ) : (
        <button
          onClick={g.giveUp}
          className="mx-auto min-h-10 px-4 text-sm font-semibold text-neutral-500 hover:text-neutral-300"
        >
          Give up and see the answers
        </button>
      )}

      {open && (
        <GridPicker
          row={grid.rows[open.row]}
          col={grid.cols[open.col]}
          named={g.named}
          left={g.left}
          onPick={pick}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

/** A row's or column's pool: its mark over its name, the name wrapping rather than cut off. */
function PoolHeading({ id, align }: { id: string; align: "center" | "end" }) {
  return (
    <span
      className={`flex min-w-0 flex-col gap-1 text-2xs font-bold leading-tight text-white sm:text-sm ${
        align === "center" ? "items-center text-center" : "items-end text-right"
      }`}
      style={{ textWrap: "balance", overflowWrap: "anywhere" }}
    >
      <PoolMark id={id} className="text-base sm:text-lg" />
      {poolDisplayInfo(id).name}
    </span>
  );
}
