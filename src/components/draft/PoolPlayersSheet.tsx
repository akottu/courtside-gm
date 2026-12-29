"use client";

import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { useEffect, useMemo } from "react";
import { playerCount, poolVersions } from "@/domain/players/pools";
import { getPoolCondition, getPoolCost, poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import TierRating from "@/components/ui/TierRating";
import { playerLine, type Player } from "@/domain/types";

/** Who took a player in the draft on screen, and for how much. */
export interface TakenPlayer {
  by: string;
  paid: number;
  mine: boolean;
  /** The season he was taken in (his other versions in the pool are gone too). */
  season?: number;
}
/** Players taken so far, by playerKey (ids repeat across a player's versions). */
export type TakenPlayers = Map<string, TakenPlayer>;
export const playerKey = (p: Pick<Player, "id" | "name">) => `${p.id}|${p.name}`;

/** Who's taken whom: every side's roster, as one map for the sheet. */
export function takenFrom(
  sides: { name: string; mine: boolean; roster: readonly ({ player: Player; paid: number } | null)[] }[],
): TakenPlayers {
  const taken: TakenPlayers = new Map();
  for (const side of sides)
    for (const e of side.roster)
      if (e) taken.set(playerKey(e.player), { by: side.name, paid: e.paid, mine: side.mine, season: e.player.season });
  return taken;
}

/**
 * Who's in a pool: every version of every player, best first, with position,
 * season, team and rating ("2023 Jokic" and "2025 Jokic" are two rows; a note
 * says each draft deals one). Opens from the ⓘ on any pool card (locked ones
 * too, so you can see who unlocks it), and from a game's Pool button, where
 * `taken` marks the version taken in this draft and dims his others. A bottom sheet on phones, a centered dialog on desktop.
 */
export default function PoolPlayersSheet({
  poolId,
  locked,
  onClose,
  taken,
}: {
  poolId: string;
  locked: boolean;
  onClose: () => void;
  taken?: TakenPlayers;
}) {
  const info = poolDisplayInfo(poolId);
  const cond = getPoolCondition(poolId);
  const cost = getPoolCost(poolId);
  const players = useMemo(() => {
    try {
      return poolVersions(poolId);
    } catch {
      return [];
    }
  }, [poolId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-overlay flex items-end justify-center bg-black/70 sm:items-center sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${info.name} players`}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-neutral-800 bg-neutral-950 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-neutral-800 px-5 pb-3 pt-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-white">
              <PoolLabel id={poolId} name={info.name} />
            </h2>
            {info.description && <p className="mt-0.5 text-xs text-neutral-500">{info.description}</p>}
            <p className="mt-1.5 text-2xs text-neutral-400">
              {playerCount(players)} players
              {taken && taken.size > 0 && ` · ${taken.size} taken in this draft`}
              {locked && cond?.description ? (
                <>
                  {" · "}
                  <span className="text-brand-400">
                    <Icon name="lock" /> {cond.description}
                  </span>
                  {cost > 0 && (
                    <span className="text-neutral-500">
                      {" "}
                      · then <Icon name="toll" /> {cost.toLocaleString()}
                    </span>
                  )}
                </>
              ) : null}
            </p>
            {players.length > playerCount(players) && (
              <p className="mt-1 text-2xs text-neutral-500">
                Some players are here in more than one season; each draft deals one of them.
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="shrink-0 rounded-full p-1.5 text-neutral-500 transition hover:bg-neutral-800 hover:text-white"
          >
            <Icon name="close" />
          </button>
        </div>

        <ol
          className="overflow-y-auto px-3 py-2"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          {players.map((p, i) => {
            const gone = taken?.get(playerKey(p));
            // The badge goes on the season that was taken; his other seasons are just dimmed.
            const took = gone && gone.season === p.season ? gone : undefined;
            return (
              <li
                key={`${p.id}-${p.name}-${p.season ?? ""}`}
                className="flex items-center gap-3 border-b border-neutral-900 px-2 py-2 last:border-0"
              >
                <span className="w-5 shrink-0 text-right font-num text-3xs text-neutral-600">{i + 1}</span>
                <div className={`min-w-0 flex-1 ${gone && !(took && took.mine) ? "opacity-50" : ""}`}>
                  <p className="font-player truncate text-sm font-semibold text-neutral-100">{p.name}</p>
                  <p className="truncate text-2xs text-neutral-500">{playerLine(p)}</p>
                </div>
                {took && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-3xs font-bold ${
                      took.mine ? "bg-brand-500/15 text-brand-400" : "bg-neutral-800 text-neutral-400"
                    }`}
                  >
                    {took.by} · ${took.paid}
                  </span>
                )}
                <TierRating rating={p.rating} className="shrink-0 font-rating text-base font-bold" />
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
