"use client";

import { useState } from "react";
import Modal from "@/components/ui/Modal";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { searchPlayers } from "@/domain/modes/startingGrid";

interface Props {
  row: string;
  col: string;
  /** Players already named (right or wrong): shown, but can't be picked again. */
  named: Set<number>;
  left: number;
  onPick: (playerId: number) => void;
  onClose: () => void;
}

/** Naming a player for one square: the two pools, a search box, the matches. */
export default function GridPicker({ row, col, named, left, onPick, onClose }: Props) {
  const [q, setQ] = useState("");
  const matches = searchPlayers(q);
  return (
    <Modal labelledBy="grid-pick-h" onClose={onClose} className="max-w-md">
      <div className="flex flex-col gap-3 rounded-2xl border border-neutral-800 bg-surface p-4">
        <h2 id="grid-pick-h" className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-white">
          <PoolLabel id={row} /> <span className="text-neutral-500">×</span> <PoolLabel id={col} />
        </h2>
        <label className="flex flex-col gap-1 text-xs text-neutral-400">
          A player in both ({left} {left === 1 ? "guess" : "guesses"} left)
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              const first = matches.find((m) => !named.has(m.id));
              if (e.key === "Enter" && first) onPick(first.id);
            }}
            placeholder="Search players"
            className="min-h-12 rounded-xl border border-neutral-700 bg-neutral-950 px-3 text-base text-white outline-none focus:border-brand-500"
          />
        </label>
        <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {matches.map((m) => {
            const used = named.has(m.id);
            return (
              <li key={m.id}>
                <button
                  disabled={used}
                  onClick={() => onPick(m.id)}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm transition hover:bg-white/5 disabled:opacity-40"
                >
                  <span className="truncate font-semibold text-white">{m.name}</span>
                  <span className="shrink-0 text-xs text-neutral-500">{used ? "already named" : m.years}</span>
                </button>
              </li>
            );
          })}
          {q.trim().length >= 2 && matches.length === 0 && (
            <li className="px-3 py-2 text-sm text-neutral-500">Nobody by that name.</li>
          )}
        </ul>
        <button onClick={onClose} className="min-h-10 text-sm font-semibold text-neutral-400 hover:text-white">
          Cancel
        </button>
      </div>
    </Modal>
  );
}
