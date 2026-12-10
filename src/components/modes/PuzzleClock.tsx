import Icon from "@/components/ui/Icon";
import { puzzleTime } from "@/domain/modes/puzzleBoards";

/**
 * The time a daily puzzle has taken (usePuzzleTimer), shown while you play and
 * held at the finish: the day board breaks ties by it. Nothing when null.
 */
export default function PuzzleClock({ seconds, done = false }: { seconds: number | null; done?: boolean }) {
  if (seconds === null) return null;
  return (
    <p
      className={`inline-flex items-center gap-1 font-mono text-sm tabular-nums ${done ? "text-white" : "text-neutral-300"}`}
      role="timer"
      aria-label={`Time ${puzzleTime(seconds)}`}
    >
      <Icon name="timer" className="text-[16px] text-violet-300" />
      {puzzleTime(seconds)}
    </p>
  );
}
