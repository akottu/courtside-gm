"use client";

import { useState } from "react";
import Icon from "@/components/ui/Icon";
import ModeRulesModal from "./ModeRulesModal";
import PoolPlayersSheet, { type TakenPlayers } from "@/components/draft/PoolPlayersSheet";
import { modeRules } from "@/domain/modes/modeRules";
import { modeInfo } from "@/components/home/modeInfo";

const pill =
  "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-neutral-800 px-3 text-xs font-semibold text-neutral-400 transition hover:border-neutral-600 hover:text-white";

/**
 * The two small buttons every game screen has, in the same spot (top right
 * of the game, above everything else): Rules, how this mode plays, and
 * Pool, everyone in the draft's pool with who's been taken so far.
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
          <Icon name="groups" /> Pool
        </button>
      )}
      {open === "rules" && steps && <ModeRulesModal name={name} steps={steps} onClose={() => setOpen(null)} />}
      {open === "players" && poolId && (
        <PoolPlayersSheet poolId={poolId} locked={false} taken={taken} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}
