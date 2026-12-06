"use client";

import { ResultActions } from "@/components/draft/ModeResults";
import { useEffect } from "react";
import Link from "next/link";
import CopyFallback from "@/components/ui/CopyFallback";
import Icon from "@/components/ui/Icon";
import { trackShare } from "@/data/track";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { useHigherLower } from "@/hooks/useHigherLower";
import { shareLine } from "@/domain/modes/higherLower";
import HlPlayerCard from "./HlPlayerCard";
import PuzzleRatingNote from "./PuzzleRatingNote";

/** How long a right guess stays up before the next player comes in. */
const REVEAL_MS = 1100;

const btn =
  "flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl text-lg font-extrabold transition disabled:opacity-40";

/** Higher or Lower: the shown player and the next, two buttons, a streak. */
export default function HigherLowerBoard({ daily }: { daily: boolean }) {
  const hl = useHigherLower(daily);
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
          Streak <span className="text-2xl font-black tabular-nums text-white">{hl.streak}</span>
        </p>
        <p className="text-sm text-neutral-400">
          Best <span className="font-bold tabular-nums text-white">{Math.max(hl.best, hl.board?.best ?? 0)}</span>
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
          rating={
            daily && hl.signedIn ? (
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
}: {
  /** The day's run as a rated game (10+ in a row wins, 5 to 9 draws). */
  rating: React.ReactNode;
  streak: number;
  best: number;
  note: string;
  share: () => void;
  copied: boolean;
  failed: string | null;
  again: (() => void) | null;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-brand-500/40 bg-brand-tint px-5 py-5 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">Run over</p>
      <p className="text-4xl font-black text-white">{streak} in a row</p>
      <p className="text-sm text-neutral-300">Your best: {best}</p>
      <p className="text-sm text-neutral-400">{note}</p>
      {rating}
      <div className="mt-1 flex flex-wrap justify-center gap-2">
        <button
          onClick={share}
          className="min-h-11 rounded-xl bg-brand-500 px-4 text-sm font-extrabold text-neutral-950 hover:bg-brand-400"
        >
          {copied ? "Copied!" : "Share my streak"}
        </button>
        {again ? (
          <button
            onClick={again}
            className="min-h-11 rounded-xl border border-neutral-700 px-4 text-sm font-bold text-neutral-200 hover:bg-white/5"
          >
            Play again
          </button>
        ) : (
          <Link
            href="/higher-lower?endless=1"
            className="flex min-h-11 items-center rounded-xl border border-neutral-700 px-4 text-sm font-bold text-neutral-200 hover:bg-white/5"
          >
            Play endless
          </Link>
        )}
      </div>
      <div className="w-full max-w-sm">
        <ResultActions origin="home" mode="higher-lower" />
      </div>
      {failed && <CopyFallback text={failed} />}
    </div>
  );
}
