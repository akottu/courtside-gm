"use client";

import PuzzleClock from "./PuzzleClock";
import { usePuzzleTimer } from "@/hooks/usePuzzleTimer";
import { useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DraftBoard from "@/components/draft/DraftBoard";
import ModeResults from "@/components/draft/ModeResults";
import CenteredMessage from "@/components/ui/CenteredMessage";
import CopyFallback from "@/components/ui/CopyFallback";
import { IconText } from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { trackShare } from "@/data/track";
import { useAuth } from "@/hooks/AuthContext";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { usePuzzleStart } from "@/hooks/usePuzzleDayBoard";
import { useRescueJob } from "@/hooks/useRescueJob";
import { practicePuzzleId } from "@/domain/modes/puzzleIds";
import { rescueShare } from "@/domain/modes/rescueJob";
import PuzzleActions from "./PuzzleActions";
import PuzzleRatingNote from "./PuzzleRatingNote";
import RescueBanner from "./RescueBanner";
import PuzzleStandings from "./PuzzleStandings";

/** Rescue Job: today's (or ?p= a practice) rescue on the draft screen, then its results and the day's board. */
export default function RescueJob() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, signInWithGoogle } = useAuth();
  const g = useRescueJob(params.get("p"));
  const { copy, copied, failed } = useCopyToClipboard();
  const { puzzle, draft, series, scores } = g;
  const startedAt = usePuzzleStart("rescue-job", g.daily);
  const seconds = usePuzzleTimer(startedAt, !!series);
  // The players already signed when you took over, marked on the results.
  const signed = useMemo(
    () => new Set([...puzzle.start.userRoster, ...puzzle.start.cpuRoster].flatMap((e) => (e ? [e.player.id] : []))),
    [puzzle],
  );

  if (!draft)
    return (
      <CenteredMessage busy fullScreen>
        Setting up the rescue…
      </CenteredMessage>
    );

  const banner = (
    <div className="flex w-full flex-col items-center gap-1">
      <RescueBanner puzzle={puzzle} />
      {!g.reopened && <PuzzleClock seconds={seconds} done={!!series} />}
    </div>
  );
  if (!series || !scores) {
    return (
      <DraftBoard
        draft={draft}
        categoryName={
          <>
            <IconText text="🛟 Rescue Job · " />
            <PoolLabel id={draft.category} />
          </>
        }
        onBid={g.bid}
        onPass={g.pass}
        onPlace={g.place}
        top={banner}
      />
    );
  }

  const won = series.winner === "user";
  const status = (
    <div className="flex flex-col items-center gap-2">
      {banner}
      {g.daily && <PuzzleRatingNote attempt={g.rating} signedIn={!!user} onSignIn={() => void signInWithGoogle()} />}
      {g.daily && user && (
        <p className="text-xs text-neutral-500">
          {g.counted === null
            ? g.error
              ? `Couldn't save your try: ${g.error}`
              : "Saving your try…"
            : g.counted
              ? "Your try is on today's board."
              : "You'd played today's already: your first try is the one on the board."}
        </p>
      )}
    </div>
  );
  const newPractice = () => router.push(`/rescue-job?p=${practicePuzzleId(Math.random())}`);

  return (
    <ModeResults
      draft={draft}
      series={series}
      userStrength={scores.user}
      cpuStrength={scores.cpu}
      recapSeries={series}
      resultText={won ? `RESCUED ${series.userWins}-${series.cpuWins}` : `SANK ${series.userWins}-${series.cpuWins}`}
      rowNote={(side, i) => {
        const e = (side === "user" ? draft.userRoster : draft.cpuRoster)[i];
        return e && signed.has(e.player.id) ? { text: "signed before", tone: "dim" } : undefined;
      }}
      status={status}
      actions={
        <div className="flex flex-col gap-2.5">
          <PuzzleActions
            mode="rescue-job"
            primary={{
              label: copied ? "Copied!" : "Share",
              icon: "share",
              onClick: () => {
                trackShare("score");
                void copy(rescueShare(puzzle, series, scores.user));
              },
            }}
            secondary={{ label: g.daily ? "Practice rescue" : "New rescue", icon: "casino", onClick: newPractice }}
            extra={g.daily ? undefined : { label: "Today's rescue", icon: "calendar_today", href: "/rescue-job" }}
          />
          {failed && <CopyFallback text={failed} />}
        </div>
      }
    >
      <PuzzleStandings format="rescue-job" day={g.day} refresh={g.saves} />
    </ModeResults>
  );
}
