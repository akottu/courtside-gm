"use client";

import { ResultActions } from "@/components/draft/ModeResults";
import { useMemo } from "react";
import Link from "next/link";
import CopyFallback from "@/components/ui/CopyFallback";
import { PoolMark } from "@/components/ui/TeamBadge";
import { trackShare } from "@/data/track";
import { useConnections } from "@/hooks/useConnections";
import { useAuth } from "@/hooks/AuthContext";
import PuzzleRatingNote from "./PuzzleRatingNote";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { CONNECTION_MISTAKES, connectionsShare, GROUP_SIZE, type ConnectionGroup } from "@/domain/modes/connections";
import { playerDirectory } from "@/domain/modes/startingGrid";
import { poolDisplayInfo } from "@/domain/progression/poolUnlocks";

/** Each group's color, easiest to hardest (the share line's squares match). */
const LEVEL_COLORS = ["#facc15", "#4ade80", "#60a5fa", "#c084fc"];

/** Connections: sixteen players, pick four that share a pool, four mistakes allowed. */
export default function ConnectionsBoard({ daily }: { daily: boolean }) {
  const c = useConnections(daily);
  const { signInWithGoogle } = useAuth();
  const { copy, copied, failed } = useCopyToClipboard();
  const names = useMemo(() => new Map(playerDirectory().map((p) => [p.id, p.name])), []);
  if (!c.puzzle || !c.state) return <div className="min-h-[420px]" />;
  const { state, puzzle } = c;
  const unsolved = state.over ? puzzle.groups.filter((g) => !state.solved.includes(g)) : [];
  const left = CONNECTION_MISTAKES - state.mistakes;

  return (
    <div className="flex flex-col gap-3">
      {[...state.solved, ...unsolved].map((g) => (
        <GroupBar key={g.pool} group={g} names={names} missed={!state.solved.includes(g)} />
      ))}

      {!state.over && (
        <>
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {c.tiles.map((id) => {
              const on = c.picked.includes(id);
              return (
                <button
                  key={id}
                  onClick={() => c.toggle(id)}
                  aria-pressed={on}
                  className={`flex min-h-16 items-center justify-center rounded-xl px-1 text-center text-xs font-bold leading-tight transition sm:min-h-20 sm:text-sm ${
                    on ? "bg-neutral-200 text-neutral-950" : "bg-surface text-white hover:bg-neutral-800"
                  }`}
                  style={{ overflowWrap: "anywhere" }}
                >
                  {names.get(id)}
                </button>
              );
            })}
          </div>
          <p className="min-h-5 text-center text-sm font-semibold text-brand-300">{c.note}</p>
          <div className="flex items-center justify-center gap-2 text-sm text-neutral-400">
            Mistakes left
            {Array.from({ length: CONNECTION_MISTAKES }, (_, i) => (
              <span key={i} className={`h-3 w-3 rounded-full ${i < left ? "bg-neutral-400" : "bg-neutral-800"}`} />
            ))}
          </div>
          <div className="flex justify-center gap-2">
            <button onClick={c.shuffle} className={outline}>
              Shuffle
            </button>
            <button onClick={c.deselect} disabled={c.picked.length === 0} className={outline}>
              Deselect
            </button>
            <button
              onClick={c.submit}
              disabled={c.picked.length !== GROUP_SIZE}
              className="min-h-11 rounded-full bg-brand-500 px-5 text-sm font-extrabold text-neutral-950 hover:bg-brand-400 disabled:opacity-40"
            >
              Submit
            </button>
          </div>
        </>
      )}

      {state.over && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-brand-500/40 bg-brand-tint px-5 py-5 text-center">
          <p className="text-3xl font-black text-white">
            {state.won ? (state.mistakes === 0 ? "Perfect!" : "Solved!") : "Out of mistakes"}
          </p>
          <p className="text-sm text-neutral-400">
            Every group is a pool. See who else is in them on{" "}
            <Link href="/pools" className="font-semibold text-neutral-200 underline">
              Player pools
            </Link>
            .
          </p>
          {daily && (
            <PuzzleRatingNote attempt={c.rating} signedIn={c.signedIn} onSignIn={() => void signInWithGoogle()} />
          )}
          <div className="flex flex-wrap justify-center gap-2">
            <button
              onClick={() => {
                trackShare("score");
                void copy(connectionsShare(puzzle, state.tries, daily ? c.day : null));
              }}
              className="min-h-11 rounded-xl bg-brand-500 px-4 text-sm font-extrabold text-neutral-950 hover:bg-brand-400"
            >
              {copied ? "Copied!" : "Share"}
            </button>
            {daily ? (
              <Link href="/connections?practice=1" className={`${outline} flex items-center`}>
                Practice puzzle
              </Link>
            ) : (
              <button onClick={c.newPractice} className={outline}>
                New puzzle
              </button>
            )}
          </div>
          <div className="w-full max-w-sm">
            <ResultActions origin="home" mode="connections" />
          </div>
          {failed && <CopyFallback text={failed} />}
        </div>
      )}
    </div>
  );
}

const outline =
  "min-h-11 rounded-full border border-neutral-700 px-4 text-sm font-bold text-neutral-200 hover:bg-white/5 disabled:opacity-40";

/** A solved (or, at the end, missed) group: its pool and its four players. */
function GroupBar({ group, names, missed }: { group: ConnectionGroup; names: Map<number, string>; missed: boolean }) {
  return (
    <div
      className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-3 text-center text-neutral-950 ${missed ? "opacity-70" : ""}`}
      style={{ background: LEVEL_COLORS[group.level] }}
    >
      <p className="flex items-center gap-1.5 text-sm font-black uppercase tracking-wide">
        <PoolMark id={group.pool} /> {poolDisplayInfo(group.pool).name}
      </p>
      <p className="text-xs font-semibold sm:text-sm">{group.players.map((id) => names.get(id)).join(", ")}</p>
    </div>
  );
}
