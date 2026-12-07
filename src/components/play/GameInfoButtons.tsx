"use client";

import { useState } from "react";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";
import PoolPlayersSheet, { type TakenPlayers } from "@/components/draft/PoolPlayersSheet";
import { modeRules } from "@/domain/modes/modeRules";
import { modeInfo } from "@/components/home/modeInfo";

const pill =
  "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-neutral-800 px-3 text-xs font-semibold text-neutral-400 transition hover:border-neutral-600 hover:text-white";

/**
 * The two small buttons every game screen has, in the same spot (top right
 * of the game, above everything else): Rules, how this mode plays, and
 * Players, everyone in the draft's pool with who's been taken so far.
 * Either is left out when there's nothing to show (no written rules, no pool).
 */
export default function GameInfoButtons({
  mode,
  poolId,
  taken,
  className = "",
}: {
  /** The catalog mode id (src/domain/modes/catalog.ts). */
  mode: string | null | undefined;
  /** The pool the draft's players come from; none for a game without one. */
  poolId?: string | null;
  taken?: TakenPlayers;
  className?: string;
}) {
  const [open, setOpen] = useState<"rules" | "players" | null>(null);
  const steps = modeRules(mode);
  if (!steps && !poolId) return null;
  const name = (mode && modeInfo(mode)?.name) ?? "This mode";
  return (
    <div className={`flex justify-end gap-2 ${className}`} data-testid="game-info">
      {steps && (
        <button type="button" onClick={() => setOpen("rules")} className={pill}>
          <Icon name="help" /> Rules
        </button>
      )}
      {poolId && (
        <button type="button" onClick={() => setOpen("players")} className={pill}>
          <Icon name="groups" /> Players
        </button>
      )}
      {open === "rules" && steps && (
        <Modal labelledBy="mode-rules-h" onClose={() => setOpen(null)}>
          <div className="flex max-h-[85vh] flex-col gap-4 overflow-y-auto rounded-2xl border border-neutral-800 bg-neutral-950 p-5">
            <h2 id="mode-rules-h" className="text-lg font-extrabold text-white">
              How {name} plays
            </h2>
            <ol className="flex flex-col gap-3">
              {steps.map((s, i) => (
                <li key={s.title} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-800 text-xs font-black text-white">
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-white">{s.title}</p>
                    <p className="text-sm text-neutral-400">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="min-h-11 rounded-xl border border-neutral-700 text-sm font-bold text-neutral-200 hover:bg-white/5"
            >
              Got it
            </button>
          </div>
        </Modal>
      )}
      {open === "players" && poolId && (
        <PoolPlayersSheet poolId={poolId} locked={false} taken={taken} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}
