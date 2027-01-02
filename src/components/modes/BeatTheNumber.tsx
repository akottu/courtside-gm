"use client";

import Title from "@/components/kit/Title";
import Eyebrow from "@/components/kit/Eyebrow";
import PuzzleClock from "./PuzzleClock";
import { usePuzzleTimer } from "@/hooks/usePuzzleTimer";
import GameInfoButtons from "@/components/play/GameInfoButtons";
import PuzzleActions from "./PuzzleActions";
import PuzzleStandings from "./PuzzleStandings";
import { useRouter, useSearchParams } from "next/navigation";
import CopyFallback from "@/components/ui/CopyFallback";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { trackShare } from "@/data/track";
import { useAuth } from "@/hooks/AuthContext";
import { useBeatTheNumber } from "@/hooks/useBeatTheNumber";
import { usePuzzleStart } from "@/hooks/usePuzzleDayBoard";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { beatShare, BTN_ROSTER, practiceBeatId, toParText } from "@/domain/modes/beatTheNumber";
import BeatNumberBoard from "./BeatNumberBoard";
import PuzzleRatingNote from "./PuzzleRatingNote";

/** Power Golf: today's puzzle (or ?p= a practice one), its result and the day's board. */
export default function BeatTheNumber() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, signInWithGoogle } = useAuth();
  const g = useBeatTheNumber(params.get("p"));
  const { copy, copied, failed } = useCopyToClipboard();
  const { puzzle, result } = g;
  const startedAt = usePuzzleStart("beat-the-number", g.daily);
  const seconds = usePuzzleTimer(startedAt, !!result);
  const bestTeam = puzzle.bestPicks.map((p) => p.player.name).join(", ");
  const bestLine =
    puzzle.best === puzzle.par
      ? `Par was $${puzzle.par}, the cheapest team that wins: ${bestTeam}.`
      : `Par was $${puzzle.par}. The cheapest team that wins cost $${puzzle.best}: ${bestTeam}.`;
  const newPractice = () => router.push(`/beat-the-number?p=${practiceBeatId(Math.random())}`);

  return (
    <div className="flex flex-col gap-5">
      <GameInfoButtons mode="beat-the-number" poolId={puzzle.pool} className="-mb-3" />
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <Eyebrow className="text-violet-300">{g.daily ? "Today's puzzle" : "Practice puzzle · rated"}</Eyebrow>
          {!g.reopened && <PuzzleClock seconds={seconds} done={!!result} />}
        </div>
        <Title size="message" className="text-white">
          Power Golf · <PoolLabel id={puzzle.pool} />
        </Title>
        <p className="text-sm text-neutral-400">
          Pick {BTN_ROSTER} who beat the team below in a best-of-7, spending as little as you can. Your score is what
          you spent, against par ({`$${puzzle.par}`}). Outscore their team and you win: the better team always takes the
          series.
          {g.daily
            ? " Today's first try is the one on the board."
            : " Practice puzzles are rated too: your first try at each one."}
        </p>
      </div>

      {result && (
        <div
          className={`flex flex-col items-center gap-2 rounded-2xl border px-5 py-5 text-center ${
            result.won ? "border-violet-400/40 bg-violet-400/5" : "border-neutral-700 bg-neutral-900/60"
          }`}
        >
          <p className="text-3xl font-title font-black text-white">
            {result.won
              ? `$${result.cost} · ${toParText(result.toPar ?? 0)}`
              : `Lost ${result.series.cpuWins}-${result.series.userWins}`}
          </p>
          <p className="text-sm text-neutral-300">
            {result.won
              ? `Won ${result.series.userWins}-${result.series.cpuWins}. ${bestLine}`
              : `No score. ${bestLine}`}
          </p>
          {(g.rating.status !== "idle" || !user) && (
            <PuzzleRatingNote attempt={g.rating} signedIn={!!user} onSignIn={() => void signInWithGoogle()} />
          )}
          {g.daily &&
            (user ? (
              <p className="text-xs text-neutral-500">
                {g.counted === null
                  ? g.error
                    ? `Couldn't save your try: ${g.error}`
                    : "Saving your try…"
                  : g.counted
                    ? "Your try is on today's board."
                    : "You'd played today's already: your first try is the one on the board."}
              </p>
            ) : (
              <button
                onClick={() => void signInWithGoogle()}
                className="text-xs font-semibold text-neutral-300 underline"
              >
                Sign in to be on the board tomorrow
              </button>
            ))}
          <div className="mt-2 w-full">
            <PuzzleActions
              mode="beat-the-number"
              primary={{
                label: copied ? "Copied!" : "Share",
                icon: "share",
                onClick: () => {
                  trackShare("score");
                  void copy(beatShare(puzzle, result));
                },
              }}
              secondary={{ label: g.daily ? "Practice puzzle" : "New puzzle", icon: "casino", onClick: newPractice }}
              extra={
                g.daily ? undefined : { label: "Today's puzzle", icon: "calendar_today", href: "/beat-the-number" }
              }
            />
          </div>
          {failed && <CopyFallback text={failed} />}
        </div>
      )}

      <BeatNumberBoard puzzle={puzzle} picked={g.picked} toggle={g.toggle} locked={!!result} />

      {!result && (
        <button
          onClick={() => void g.play()}
          disabled={g.picked.length !== BTN_ROSTER}
          className="sticky bottom-3 min-h-14 rounded-2xl bg-violet-400 text-lg font-extrabold text-violet-950 shadow-lg transition hover:bg-violet-300 disabled:opacity-40"
        >
          {g.picked.length === BTN_ROSTER ? "Play the series" : `Pick ${BTN_ROSTER - g.picked.length} more`}
        </button>
      )}

      {result && <PuzzleStandings format="beat-the-number" day={g.day} refresh={g.saves} />}
    </div>
  );
}
