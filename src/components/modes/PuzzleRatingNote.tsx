import Coins from "@/components/ui/Coins";
import type { RatedAttemptState } from "@/hooks/useDailyRating";

interface Props {
  /** Perfect Team's attempt, or any daily puzzle's rated try (the same shape). */
  attempt: RatedAttemptState;
  signedIn: boolean;
  onSignIn: () => void;
}

const RESULT = { 1: "Win", 0.5: "Draw", 0: "Loss" } as const;

/** Under a rated puzzle's result (Perfect Team, and each daily puzzle): win, draw or loss, and how the ratings moved. */
export default function PuzzleRatingNote({ attempt, signedIn, onSignIn }: Props) {
  if (!signedIn)
    return (
      <p className="text-sm text-neutral-400">
        <button onClick={onSignIn} className="font-bold text-violet-300 underline hover:text-violet-200">
          Sign in
        </button>{" "}
        to get a puzzle rating: every puzzle is rated, and solving one beats it.
      </p>
    );
  if (attempt.status === "idle" || attempt.status === "sending")
    return <p className="text-sm text-neutral-500">Rating your try…</p>;
  if (attempt.status === "failed")
    return <p className="text-sm text-red-300">Couldn&apos;t rate this one: {attempt.error}.</p>;
  const o = attempt.outcome;
  if (!o.rated)
    return (
      <p className="text-sm text-neutral-400">
        Only your first try at a puzzle is rated (your rating is {o.rating}). This one is rated {o.puzzleRating}.
      </p>
    );
  const tone = o.result === 1 ? "text-emerald-400" : o.result === 0.5 ? "text-brand-300" : "text-red-400";
  return (
    <p className="text-sm text-neutral-300">
      <span className={`font-extrabold ${tone}`}>{RESULT[o.result]}</span> against a puzzle rated {o.puzzleRating}. Your
      puzzle rating: <span className="font-black tabular-nums text-white">{o.rating}</span>{" "}
      <span className={`font-bold tabular-nums ${o.change >= 0 ? "text-emerald-400" : "text-red-400"}`}>
        ({o.change >= 0 ? "+" : ""}
        {o.change})
      </span>
      {!!o.coins && (
        <>
          {" "}
          · <Coins amount={o.coins} />
        </>
      )}
    </p>
  );
}
