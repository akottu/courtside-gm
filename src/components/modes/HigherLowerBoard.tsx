"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { useEffect } from "react";
import CopyFallback from "@/components/ui/CopyFallback";
import Icon from "@/components/ui/Icon";
import { trackShare } from "@/data/track";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { useHigherLower } from "@/hooks/useHigherLower";
import { shareLine } from "@/domain/modes/higherLower";
import PuzzleClock from "./PuzzleClock";
import { usePuzzleTimer } from "@/hooks/usePuzzleTimer";
import HlPlayerCard from "./HlPlayerCard";
import { usePuzzleStart } from "@/hooks/usePuzzleDayBoard";
import PuzzleActions from "./PuzzleActions";
import PuzzleStandings from "./PuzzleStandings";
import PuzzleRatingNote from "./PuzzleRatingNote";

/** How long a right guess stays up before the next player comes in. */
const REVEAL_MS = 1100;

const btn =
  "flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl text-lg font-extrabold transition disabled:opacity-40";

/** Higher or Lower: the shown player and the next, two buttons, a streak. */
export default function HigherLowerBoard({ daily }: { daily: boolean }) {
  const hl = useHigherLower(daily);
  const startedAt = usePuzzleStart("higher-lower", daily);
  const seconds = usePuzzleTimer(startedAt, hl.phase === "over");
  const { copy, copied, failed } = useCopyToClipboard();

  useEffect(() => {
    if (hl.phase !== "reveal") return;
    const t = setTimeout(hl.advance, REVEAL_MS);
    return () => clearTimeout(t);
  }, [hl.phase, hl.advance]);

  // Keys: ↑ / H for higher, ↓ / L for lower.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" || e.key.toLowerCase() === "h") hl.guess("higher");
      if (e.key === "ArrowDown" || e.key.toLowerCase() === "l") hl.guess("lower");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hl]);

  const playedToday = daily && hl.doneToday !== null && hl.phase === "guess" && hl.streak === 0;
  if (playedToday) {
    return (
      <Finished
        streak={hl.doneToday!}
        best={hl.best}
        note="You've played today's run. A new one comes at midnight Eastern."
        share={() => {
          trackShare("score");
          void copy(shareLine(hl.doneToday!, true, hl.day));
        }}
        copied={copied}
        failed={failed}
        again={null}
        rating={null}
        day={hl.day}
        refresh={null}
      />
    );
  }
  if (!hl.shown || !hl.next) return <div className="min-h-[420px]" />;

  const over = hl.phase === "over";
  const verdict = hl.lastRight === null ? null : hl.lastRight ? "right" : "wrong";
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between rounded-2xl border border-neutral-800 bg-surface px-4 py-3">
        <p className="text-sm text-neutral-300">
          Streak <span className="text-2xl font-black font-bignum text-white">{hl.streak}</span>
        </p>
        <PuzzleClock seconds={seconds} done={over} />
        <p className="text-sm text-neutral-400">
          Best <span className="font-bold font-num text-white">{Math.max(hl.best, hl.board?.best ?? 0)}</span>
        </p>
      </div>

      <div className="flex flex-col items-stretch gap-3 sm:flex-row">
        <HlPlayerCard player={hl.shown} revealed label="Rated" />
        <div className="-my-1 flex items-center justify-center text-xs font-bold uppercase tracking-widest text-neutral-500 sm:my-0 sm:text-sm">
          vs
        </div>
        <HlPlayerCard player={hl.next} revealed={hl.phase !== "guess"} verdict={verdict} label="Higher or lower?" />
      </div>

      {over ? (
        <Finished
          streak={hl.streak}
          best={Math.max(hl.best, hl.board?.best ?? 0)}
          note={
            hl.signedIn
              ? hl.board
                ? hl.board.counted
                  ? "On the board."
                  : "Only your first try at today's run counts on the board."
                : "Saving…"
              : "Sign in to put your streaks on the board."
          }
          share={() => {
            trackShare("score");
            void copy(shareLine(hl.streak, daily, hl.day));
          }}
          copied={copied}
          failed={failed}
          again={daily ? null : hl.restart}
          day={hl.day}
          refresh={hl.board?.counted ?? null}
          rating={
            hl.signedIn ? (
              <PuzzleRatingNote
                attempt={hl.board?.rating ? { status: "done", outcome: hl.board.rating } : { status: "sending" }}
                signedIn
                onSignIn={() => undefined}
              />
            ) : null
          }
        />
      ) : (
        <div className="flex gap-3">
          <button
            onClick={() => hl.guess("higher")}
            disabled={hl.phase !== "guess"}
            className={`${btn} bg-emerald-500 text-neutral-950 hover:bg-emerald-400`}
          >
            <Icon name="keyboard_arrow_up" /> Higher
          </button>
          <button
            onClick={() => hl.guess("lower")}
            disabled={hl.phase !== "guess"}
            className={`${btn} bg-red-500 text-white hover:bg-red-400`}
          >
            <Icon name="keyboard_arrow_down" /> Lower
          </button>
        </div>
      )}
    </div>
  );
}

function Finished({
  streak,
  best,
  note,
  share,
  copied,
  failed,
  again,
  rating,
  day,
  refresh,
}: {
  /** The run as a rated game, the day's or an endless one (10+ in a row wins, 5 to 9 draws). */
  rating: React.ReactNode;
  streak: number;
  best: number;
  note: string;
  share: () => void;
  copied: boolean;
  failed: string | null;
  again: (() => void) | null;
  /** Today, for the day's board; `refresh` reloads it once the run is saved. */
  day: string;
  refresh: unknown;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-violet-400/40 bg-violet-400/5 px-5 py-5 text-center">
        <Eyebrow className="text-neutral-400">Run over</Eyebrow>
        <p className="text-4xl font-title font-black text-white">{streak} in a row</p>
        <p className="text-sm text-neutral-300">Your best: {best}</p>
        <p className="text-sm text-neutral-400">{note}</p>
        {rating}
        <div className="mt-2 w-full">
          <PuzzleActions
            mode="higher-lower"
            primary={{ label: copied ? "Copied!" : "Share my streak", icon: "share", onClick: share }}
            secondary={
              again
                ? { label: "Play again", icon: "replay", onClick: again }
                : { label: "Play endless", icon: "all_inclusive", href: "/higher-lower?endless=1" }
            }
          />
        </div>
        {failed && <CopyFallback text={failed} />}
      </div>
      <PuzzleStandings format="higher-lower" day={day} refresh={refresh} />
    </div>
  );
}
