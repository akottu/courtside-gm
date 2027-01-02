"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon from "@/components/ui/Icon";
import PlayerCard from "./PlayerCard";
import type { DraftState } from "@/domain/draft/draft";
import { SNAKE_POOL_SIZE, snakeOnClock, snakePicks } from "@/domain/modes/snakeDraft";
import { surname } from "@/domain/players/names";

/** Last name, for the pick strip ("Siakam"). */

/**
 * Snake Draft: the pick order (whose turn each pick is, with who went), the
 * last pick, and the board. On your turn the board is buttons: tap a player
 * and he's yours. On theirs it's there to plan with.
 */
export default function SnakePicker({
  draft,
  onPick,
  opponent = "CPU",
  disabled = false,
}: {
  /** From the picker's own side. */
  draft: DraftState;
  onPick?: (playerId: number) => void;
  opponent?: string;
  /** While your pick is on its way (head-to-head). */
  disabled?: boolean;
}) {
  const order = draft.snake?.order ?? [];
  const picks = snakePicks(draft);
  const now = picks.length;
  const onClock = snakeOnClock(draft);
  const mine = onClock === "user" && !!onPick;
  const last = picks[now - 1];
  const again = mine && order[now + 1] === "user";
  const board = [...draft.queue].sort((a, b) => b.rating - a.rating);
  const leftOver = board.length - (order.length - now);

  return (
    <div className="flex w-full flex-col gap-2.5">
      <ol aria-label="Pick order" className="grid grid-cols-5 gap-1">
        {order.map((side, i) => {
          const done = picks[i];
          const current = i === now && onClock !== null;
          return (
            <li
              key={i}
              className={`flex min-w-0 flex-col items-center rounded-lg border px-1 py-1 text-center ${
                current
                  ? "border-amber-400 bg-amber-400/15"
                  : side === "user"
                    ? "border-brand-500/30 bg-brand-500/5"
                    : "border-neutral-800 bg-neutral-900/60"
              } ${done ? "opacity-70" : ""}`}
            >
              <Eyebrow as="span" size="xs" className="text-neutral-500">
                {i + 1}
              </Eyebrow>
              <span className={`text-2xs font-bold ${side === "user" ? "text-brand-400" : "text-neutral-300"}`}>
                {side === "user" ? "You" : opponent}
              </span>
              <span className="w-full truncate text-3xs text-neutral-400">
                {done ? surname(done.player.name) : current ? "on clock" : " "}
              </span>
            </li>
          );
        })}
      </ol>

      {last && (
        <p className="animate-pop text-center text-xs text-neutral-400" key={now}>
          {last.side === "user" ? "You took" : `${opponent} took`}{" "}
          <span className="font-semibold text-neutral-100">{last.player.name}</span>
        </p>
      )}

      {mine ? (
        <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-center">
          <p className="text-sm font-bold text-amber-300">
            <Icon name="sync_alt" /> Your pick · {now + 1} of {order.length}
          </p>
          <p className="text-2xs text-neutral-400">
            Tap a player and he&rsquo;s yours.{again ? " You pick again right after." : ""}
          </p>
        </div>
      ) : onClock ? (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 px-4 py-2.5 text-center">
          <p className="animate-pulse text-sm font-semibold text-neutral-300">
            <Icon name="sync_alt" /> {opponent} is picking…
          </p>
          <p className="text-2xs text-neutral-500">
            {order[now + 1] === "user" ? "You're up next." : `Then ${opponent} again.`}
          </p>
        </div>
      ) : null}

      <div
        role="group"
        aria-label="Players on the board"
        className="flex max-h-[26rem] flex-col gap-1.5 overflow-y-auto pr-0.5"
      >
        {board.map((p) =>
          mine ? (
            <button
              key={p.id}
              disabled={disabled}
              onClick={() => onPick?.(p.id)}
              className="rounded-xl text-left transition hover:ring-1 hover:ring-amber-400 disabled:opacity-50"
            >
              <PlayerCard player={p} showRating size="row" />
            </button>
          ) : (
            <div key={p.id}>
              <PlayerCard player={p} showRating size="row" />
            </div>
          ),
        )}
      </div>
      {leftOver > 0 && (
        <Eyebrow size="xs" className="text-center text-neutral-600">
          {SNAKE_POOL_SIZE} on the board · {leftOver} won&rsquo;t get picked
        </Eyebrow>
      )}
    </div>
  );
}
