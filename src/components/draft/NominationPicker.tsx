"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon from "@/components/ui/Icon";
import PlayerCard from "./PlayerCard";
import { nominatable, type DraftState } from "@/domain/draft/draft";

/**
 * Nomination mode: the players you can put up for bid, best first. Players
 * who just went unsold are shown dimmed until everyone else has had a turn.
 */
export default function NominationPicker({
  draft,
  onPick,
  disabled = false,
}: {
  /** From the picker's own side. */
  draft: DraftState;
  onPick: (playerId: number) => void;
  disabled?: boolean;
}) {
  const open = nominatable(draft);
  const openIds = new Set(open.map((p) => p.id));
  const held = draft.queue.filter((p) => !openIds.has(p.id));
  const byRating = [...open].sort((a, b) => b.rating - a.rating);
  return (
    <div className="flex w-full flex-col gap-2">
      <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-center">
        <p className="text-sm font-bold text-amber-300">
          <Icon name="my_location" /> Your nomination
        </p>
        <p className="text-2xs text-neutral-400">
          Pick who goes up for bid next. You&rsquo;ll bid on them right after.
        </p>
      </div>
      <div className="flex max-h-[26rem] flex-col gap-1.5 overflow-y-auto pr-0.5">
        {byRating.map((p) => (
          <button
            key={p.id}
            disabled={disabled}
            onClick={() => onPick(p.id)}
            className="rounded-xl text-left transition hover:ring-1 hover:ring-amber-400 disabled:opacity-50"
          >
            <PlayerCard player={p} showRating size="row" />
          </button>
        ))}
      </div>
      {held.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <Eyebrow size="xs" className="text-center text-neutral-600">
            Unsold · back once the rest have gone up
          </Eyebrow>
          {held.map((p) => (
            <div key={p.id} className="opacity-40">
              <PlayerCard player={p} showRating size="row" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** While the other side is choosing who goes up. */
export function NominationWaiting({ opponent }: { opponent: string }) {
  return (
    <div className="w-full rounded-xl border border-neutral-800 bg-neutral-900/50 px-4 py-6 text-center">
      <p className="animate-pulse text-sm font-semibold text-neutral-300">
        <Icon name="my_location" /> {opponent} is choosing who goes up for bid…
      </p>
    </div>
  );
}

/** Above the player up for bid: who put them there. */
export function NominatedBy({ draft, opponent }: { draft: DraftState; opponent: string }) {
  const by = draft.nomination?.by;
  if (!by) return null;
  return (
    <p className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-0.5 text-2xs font-semibold text-amber-300">
      <Icon name="my_location" /> Nominated by {by === "user" ? "you" : opponent}
    </p>
  );
}
