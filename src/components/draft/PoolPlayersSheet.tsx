"use client";

import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon from "@/components/ui/Icon";
import { useEffect, useMemo } from "react";
import { getPool } from "@/domain/players/pools";
import { getPoolCondition, getPoolCost, poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import { getTier } from "@/domain/players/tiers";

/**
 * Who's in a pool: every player, best first, with position, team and rating.
 * Opens from the ⓘ on any pool card (locked ones too, so you can see who
 * unlocks it). A bottom sheet on phones, a centered dialog on desktop.
 */
export default function PoolPlayersSheet({
  poolId,
  locked,
  onClose,
}: {
  poolId: string;
  locked: boolean;
  onClose: () => void;
}) {
  const info = poolDisplayInfo(poolId);
  const cond = getPoolCondition(poolId);
  const cost = getPoolCost(poolId);
  const players = useMemo(() => {
    try {
      return [...getPool(poolId)].sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-6"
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
            <p className="mt-1.5 text-[11px] text-neutral-400">
              {players.length} players
              {locked && cond?.description ? (
                <>
                  {" · "}
                  <span className="text-amber-400">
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
          {players.map((p, i) => (
            <li
              key={`${p.id}-${p.name}`}
              className="flex items-center gap-3 border-b border-neutral-900 px-2 py-2 last:border-0"
            >
              <span className="w-5 shrink-0 text-right font-mono text-[10px] text-neutral-600">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-neutral-100">{p.name}</p>
                <p className="truncate text-[11px] text-neutral-500">
                  {p.positions.join("/")} · {p.teams[0]} · {p.era}
                </p>
              </div>
              <span className="shrink-0 font-mono text-base font-bold" style={{ color: getTier(p.rating).color }}>
                {p.rating}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
