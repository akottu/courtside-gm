"use client";

import Icon from "@/components/ui/Icon";
import PlayerCard from "./PlayerCard";
import type { DraftState } from "@/domain/draft/draft";

/**
 * Franchise Tag's first move: tag one player on the board, in secret. On
 * your turn the board is buttons; once you've tagged, it says so and waits
 * for the other GM.
 */
export default function TagPicker({
  draft,
  opponent = "CPU",
  onTag,
  disabled = false,
}: {
  draft: DraftState;
  opponent?: string;
  onTag?: (playerId: number) => void;
  disabled?: boolean;
}) {
  const tags = draft.tags;
  if (!tags) return null;
  const mine = tags.user === null && draft.nomination?.next === "user" && !!onTag;
  const myTag = draft.queue.find((p) => p.id === tags.user);
  const board = [...draft.queue].sort((a, b) => b.rating - a.rating);
  return (
    <div className="flex w-full flex-col gap-2.5">
      {mine ? (
        <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-center">
          <p className="text-sm font-bold text-amber-300">
            <Icon name="loyalty" /> Tag one player, in secret
          </p>
          <p className="text-2xs text-neutral-400">
            Win him and you pay half. If {opponent} wins him, it pays double. {opponent} tags one too.
          </p>
        </div>
      ) : (
        <p className="w-full rounded-xl border border-neutral-800 bg-neutral-900/50 px-4 py-3 text-center text-sm font-semibold text-neutral-300">
          {myTag && (
            <span className="block text-amber-300">
              <Icon name="loyalty" /> You tagged {myTag.name}
            </span>
          )}
          <span className="animate-pulse">{opponent} is choosing its tag…</span>
        </p>
      )}
      <div
        role="group"
        aria-label="Players on the board"
        className="flex max-h-[26rem] flex-col gap-1.5 overflow-y-auto pr-0.5"
      >
        {board.map((p) =>
          mine ? (
            <button
              key={p.id}
              type="button"
              disabled={disabled}
              onClick={() => onTag?.(p.id)}
              className="rounded-xl text-left transition hover:ring-1 hover:ring-amber-400 disabled:opacity-50"
            >
              <PlayerCard player={p} showRating size="row" />
            </button>
          ) : (
            <div key={p.id} className={p.id === tags.user ? "rounded-xl ring-1 ring-amber-400" : ""}>
              <PlayerCard player={p} showRating size="row" />
            </div>
          ),
        )}
      </div>
    </div>
  );
}
