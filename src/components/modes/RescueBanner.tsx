import type { RescuePuzzle } from "@/domain/modes/rescueJob";
import Icon from "@/components/ui/Icon";

/** Above the draft: what you inherited, and whether this is today's rescue or practice. */
export default function RescueBanner({ puzzle }: { puzzle: RescuePuzzle }) {
  const { spent, names } = puzzle.inherited;
  const { userBudget, cpuBudget } = puzzle.start;
  return (
    <div className="rounded-xl border border-violet-400/25 bg-violet-400/5 px-4 py-2.5 text-center text-xs text-violet-100">
      <Icon name="ambulance" /> You took over halfway. The GM before you spent{" "}
      <span className="font-money font-bold text-red-300">${spent}</span> on {names.join(", ")}. You have{" "}
      <span className="font-money font-bold text-white">${userBudget}</span> left; the CPU has{" "}
      <span className="font-money font-bold text-neutral-300">${cpuBudget}</span> and a stronger start.
      <span className="mt-0.5 block text-violet-300/80">
        {puzzle.daily
          ? "Today's rescue: the same draft for everyone, and your first try is the one on the board."
          : "Practice rescue: rated too (your first try at each one), and there's always another."}
      </span>
    </div>
  );
}
