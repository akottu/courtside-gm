import type { DraftState } from "@/domain/draft/draft";
import Icon from "@/components/ui/Icon";
import type { GameModeId } from "@/domain/modes/modes";
import { SNAKE_PICKS_EACH, SNAKE_POOL_SIZE } from "@/domain/modes/snakeDraft";

/** What's different about this mode, over the draft. Standard and Full GM (its own panel) have none. */
export default function ModeBanner({ modeId, draft }: { modeId: GameModeId; draft: DraftState }) {
  const box = "rounded-xl border px-4 py-2.5 text-center text-xs";
  if (modeId === "blacktop") {
    return (
      <div className={`${box} border-amber-400/20 bg-amber-400/5 text-amber-200`}>
        Guard · Wing · Big &mdash; $15 each, one game to 21. 1s inside the arc, 2s outside.
      </div>
    );
  }
  if (modeId === "nomination") {
    return (
      <div className={`${box} border-amber-400/20 bg-amber-400/5 text-amber-200`}>
        <Icon name="my_location" /> You and the CPU take turns picking who goes up for bid. Unsold players wait until
        the rest have gone up.
      </div>
    );
  }
  if (modeId === "snake-draft") {
    return (
      <div className={`${box} border-amber-400/20 bg-amber-400/5 text-amber-200`}>
        <Icon name="sync_alt" /> No money: take turns picking from the board, 1-2-2-2-2-1, {SNAKE_PICKS_EACH} each.{" "}
        {SNAKE_POOL_SIZE - 2 * SNAKE_PICKS_EACH} are left over.
      </div>
    );
  }
  if (modeId === "sunk-cost") {
    return (
      <div className={`${box} border-amber-400/20 bg-amber-400/5 text-amber-200`}>
        <Icon name="money_off" /> $50 each, and a bid you lose is still spent. Ties refund both bids. Pick your fights.
      </div>
    );
  }
  if (modeId === "deficit") {
    // Starting money: what's left plus what's been paid (lost bids aren't spent in Deficit).
    const start = (budget: number, roster: DraftState["userRoster"]) =>
      budget + roster.reduce((s, e) => s + (e?.paid ?? 0), 0);
    const mine = start(draft.userBudget, draft.userRoster);
    const theirs = start(draft.cpuBudget, draft.cpuRoster);
    return (
      <div className={`${box} border-amber-400/20 bg-amber-400/5 text-amber-200`}>
        <Icon name="trending_down" /> You start with <span className="font-bold text-red-400">${mine}</span> vs the
        CPU&rsquo;s <span className="font-bold text-neutral-300">${theirs}</span> &mdash;{" "}
        <span className="font-bold text-red-400">${theirs - mine} deficit</span>
      </div>
    );
  }
  return null;
}
