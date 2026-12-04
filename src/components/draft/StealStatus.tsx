import Icon from "@/components/ui/Icon";
import type { DraftState } from "@/domain/draft/draft";
import { STEAL_MARKUP } from "@/domain/modes/steal";

/** The steal markup as a percentage ("50"). */
const MARKUP_PCT = Math.round((STEAL_MARKUP - 1) * 100);

/** Steal's strip above the board: steals each side has left, and the last steal made. */
export default function StealStatus({ draft, opponent = "CPU" }: { draft: DraftState; opponent?: string }) {
  const steal = draft.steal;
  if (!steal) return null;
  const last = steal.last;
  return (
    <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-2.5 text-center text-xs text-amber-100">
      <p>
        <Icon name="back_hand" /> When {opponent} wins a player you can take him for their price + {MARKUP_PCT}%.
      </p>
      <p className="mt-1.5 flex flex-wrap justify-center gap-x-3 gap-y-0.5 font-mono">
        <span>
          Your steals <span className="font-bold text-white">{steal.left.user}</span>
        </span>
        <span className="text-neutral-400">
          {opponent} {steal.left.cpu}
        </span>
        {last && (
          <span className="text-amber-300">
            {last.by === "user" ? "You" : opponent} stole {last.player.name} (${last.price})
          </span>
        )}
      </p>
    </div>
  );
}
