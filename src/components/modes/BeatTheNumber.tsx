"use client";

import { ResultActions } from "@/components/draft/ModeResults";
import GameInfoButtons from "@/components/play/GameInfoButtons";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Avatar from "@/components/ui/Avatar";
import CopyFallback from "@/components/ui/CopyFallback";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { trackShare } from "@/data/track";
import { useAuth } from "@/hooks/AuthContext";
import { useBeatTheNumber, type BeatBoardRow } from "@/hooks/useBeatTheNumber";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { beatShare, BTN_ROSTER, practiceBeatId, toParText } from "@/domain/modes/beatTheNumber";
import BeatNumberBoard from "./BeatNumberBoard";
import PuzzleRatingNote from "./PuzzleRatingNote";

/** Beat the Number: today's puzzle (or ?p= a practice one), its result and the day's board. */
export default function BeatTheNumber() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, signInWithGoogle } = useAuth();
  const g = useBeatTheNumber(params.get("p"));
  const { copy, copied, failed } = useCopyToClipboard();
  const { puzzle, result } = g;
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
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-rose-300">
          {g.daily ? "Today's puzzle" : "Practice puzzle"}
        </p>
        <h1 className="text-2xl font-extrabold text-white">
          Beat the Number · <PoolLabel id={puzzle.pool} />
        </h1>
        <p className="text-sm text-neutral-400">
          Pick {BTN_ROSTER} who beat the team below in a best-of-7, spending as little as you can. Your score is what
          you spent, against par ({`$${puzzle.par}`}). Outscore their team and you win: the better team always takes the
          series.
          {g.daily && " Today's first try is the one on the board."}
        </p>
      </div>

      {result && (
        <div
          className={`flex flex-col items-center gap-2 rounded-2xl border px-5 py-5 text-center ${
            result.won ? "border-rose-400/40 bg-rose-400/5" : "border-neutral-700 bg-neutral-900/60"
          }`}
        >
          <p className="text-3xl font-black text-white">
            {result.won
              ? `$${result.cost} · ${toParText(result.toPar ?? 0)}`
              : `Lost ${result.series.cpuWins}-${result.series.userWins}`}
          </p>
          <p className="text-sm text-neutral-300">
            {result.won
              ? `Won ${result.series.userWins}-${result.series.cpuWins}. ${bestLine}`
              : `No score. ${bestLine}`}
          </p>
          {g.daily && g.rating.status !== "idle" && (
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
          <div className="mt-1 flex flex-wrap justify-center gap-2">
            <button
              onClick={() => {
                trackShare("score");
                void copy(beatShare(puzzle, result));
              }}
              className="min-h-11 rounded-xl bg-rose-400 px-4 text-sm font-extrabold text-rose-950 hover:bg-rose-300"
            >
              {copied ? "Copied!" : "Share"}
            </button>
            <button
              onClick={newPractice}
              className="min-h-11 rounded-xl border border-neutral-700 px-4 text-sm font-bold text-neutral-200 hover:bg-white/5"
            >
              {g.daily ? "Practice puzzle" : "New puzzle"}
            </button>
            {!g.daily && (
              <Link
                href="/beat-the-number"
                className="flex min-h-11 items-center rounded-xl border border-neutral-700 px-4 text-sm font-bold text-neutral-200 hover:bg-white/5"
              >
                Today&apos;s puzzle
              </Link>
            )}
          </div>
          <div className="w-full max-w-sm">
            <ResultActions origin="home" mode="beat-the-number" />
          </div>
          {failed && <CopyFallback text={failed} />}
        </div>
      )}

      <BeatNumberBoard puzzle={puzzle} picked={g.picked} toggle={g.toggle} locked={!!result} />

      {!result && (
        <button
          onClick={() => void g.play()}
          disabled={g.picked.length !== BTN_ROSTER}
          className="sticky bottom-3 min-h-14 rounded-2xl bg-rose-400 text-lg font-extrabold text-rose-950 shadow-lg transition hover:bg-rose-300 disabled:opacity-40"
        >
          {g.picked.length === BTN_ROSTER ? "Play the series" : `Pick ${BTN_ROSTER - g.picked.length} more`}
        </button>
      )}

      {g.daily && g.board && <DayBoard rows={g.board} meId={user?.id ?? null} />}
    </div>
  );
}

function DayBoard({ rows, meId }: { rows: BeatBoardRow[]; meId: string | null }) {
  return (
    <section aria-labelledby="btn-board-h" className="flex flex-col gap-2">
      <h2 id="btn-board-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
        Today&apos;s board · least spent wins
      </h2>
      {rows.length === 0 ? (
        <p className="rounded-xl border border-neutral-800 px-4 py-4 text-center text-xs text-neutral-500">
          No one yet. Be the first on the board.
        </p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {rows.slice(0, 20).map((r, i) => (
            <li
              key={r.user_id}
              className={`flex min-h-11 items-center gap-3 rounded-xl border px-3 py-1.5 ${
                r.user_id === meId ? "border-rose-400/50 bg-rose-400/5" : "border-neutral-800 bg-surface"
              }`}
            >
              <span className="w-5 text-center font-mono text-xs font-bold text-neutral-500">
                {r.won ? i + 1 : "–"}
              </span>
              <Avatar name={r.display_name} url={r.avatar_url} size={24} />
              <Link href={`/profile/${r.user_id}`} className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
                {r.display_name}
              </Link>
              {r.won ? (
                <span className="font-mono text-sm font-bold text-rose-300">
                  ${r.cost} <span className="text-neutral-500">{toParText(r.cost - r.par)}</span>
                </span>
              ) : (
                <span className="font-mono text-xs text-red-400">lost {r.series_result}</span>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
