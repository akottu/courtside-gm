import Icon from "@/components/ui/Icon";
import type { DraftState } from "@/domain/draft/draft";
import { ONE_MAN_REST_WEIGHT, ONE_MAN_STAR_WEIGHT, starOf } from "@/domain/modes/oneManShow";

/**
 * One-Man Show's reminder above the board: the scoring, and each side's star
 * so far (its best player once position fit is counted).
 */
export default function OneManShowBanner({ draft, opponent = "CPU" }: { draft: DraftState; opponent?: string }) {
  const mine = starOf(draft.userRoster);
  const theirs = starOf(draft.cpuRoster);
  return (
    <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-2.5 text-center text-xs text-amber-200">
      <Icon name="mic" /> Your best player counts {ONE_MAN_STAR_WEIGHT}× in the team score, the other four{" "}
      {ONE_MAN_REST_WEIGHT}× each.{" "}
      <span className="font-semibold text-white">
        Your star: {mine ? `${mine.player.name} (${mine.player.rating})` : "none yet"}
      </span>
      {" · "}
      {opponent}&rsquo;s: {theirs ? `${theirs.player.name} (${theirs.player.rating})` : "none yet"}
    </div>
  );
}
