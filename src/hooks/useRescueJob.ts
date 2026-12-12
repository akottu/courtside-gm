"use client";

import { useMyPuzzleTry, useRecordPuzzleDay } from "./usePuzzleDays";
import { useEffect, useMemo, useRef, useState } from "react";
import { submitRescue } from "@/data/rescueJob";
import type { DraftState } from "@/domain/draft/draft";
import { dailyPuzzleId, isDailyPuzzleId, isPuzzleId } from "@/domain/modes/puzzleIds";
import {
  makeRescuePuzzle,
  rescueAdvance,
  rescueBid,
  rescueMoves,
  rescueReplay,
  rescueSeries,
  rescueTeamScore,
  RESCUE_PASS,
  type RescueMove,
} from "@/domain/modes/rescueJob";
import { currentDay } from "@/domain/progression/missions";
import { useAuth } from "./AuthContext";
import { readCached, writeCached } from "./useCachedState";
import type { RatedAttemptState } from "./useDailyRating";
import { useModeDraft, type DraftSteps } from "./useModeDraft";

/**
 * A Rescue Job: today's (no id) or a practice one. The draft runs on the
 * shared draft screen, every step seeded by the puzzle (so the server can
 * replay it). The try is sent once the draft is done (signed in): the first
 * try at each rescue is rated. Today's is also remembered in this browser so
 * coming back shows it, and goes on the day's board.
 */
export function useRescueJob(practiceId: string | null) {
  const { user } = useAuth();
  const day = currentDay();
  const id = practiceId && isPuzzleId(practiceId, day) ? practiceId : dailyPuzzleId(day);
  const daily = isDailyPuzzleId(id);
  const recordDay = useRecordPuzzleDay("rescue-job");
  const puzzle = useMemo(() => makeRescuePuzzle(id), [id]);
  const steps = useMemo<DraftSteps>(
    () => ({
      act: (d, action) => {
        const move: RescueMove = action.passed
          ? RESCUE_PASS
          : Math.max(0, Math.min(Math.round(action.amount), Math.max(0, d.userBudget)));
        return rescueBid(puzzle, d, move) ?? d;
      },
      advance: (d) => rescueAdvance(puzzle, d),
    }),
    [puzzle],
  );
  const { draft, setDraft, bid, pass, place } = useModeDraft(null, steps);
  const cacheKey = `rescue:${id}`;

  // Opened on a try already played (this browser or another device), not played here.
  const [reopened, setReopened] = useState(false);

  // A fresh draft, or today's finished one if this browser played it already.
  useEffect(() => {
    const saved = daily ? readCached<RescueMove[]>(cacheKey) : null;
    const replayed = saved && rescueReplay(puzzle, saved);
    setReopened(Boolean(replayed));
    setDraft(replayed || puzzle.start);
  }, [puzzle, daily, cacheKey, setDraft]);

  const done = draft?.phase === "done";
  const series = useMemo(() => (draft && done ? rescueSeries(puzzle, draft) : null), [draft, done, puzzle]);
  const scores = useMemo(
    () =>
      draft && done
        ? { user: rescueTeamScore(draft.userRoster, puzzle.pool), cpu: rescueTeamScore(draft.cpuRoster, puzzle.pool) }
        : null,
    [draft, done, puzzle],
  );

  const [counted, setCounted] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The try as a rated game against the rescue (win the series and you win): today's or a practice one.
  const [rating, setRating] = useState<RatedAttemptState>({ status: "idle" });
  // A new rescue starts with nothing sent.
  useEffect(() => {
    setRating({ status: "idle" });
    setCounted(null);
    setError(null);
  }, [id]);
  const [boardTick, setBoardTick] = useState(0);
  const sentFor = useRef<string | null>(null);

  // Played on another device: the account's moves reopen its recap here too (already on the board, so not sent again).
  const mine = useMyPuzzleTry("rescue-job", daily);
  useEffect(() => {
    if (!daily || !mine?.moves || readCached<RescueMove[]>(cacheKey)) return;
    const replayed = rescueReplay(puzzle, mine.moves as RescueMove[]);
    if (!replayed) return;
    sentFor.current = id;
    writeCached(cacheKey, mine.moves);
    setReopened(true);
    setDraft(replayed);
  }, [mine, daily, cacheKey, puzzle, id, setDraft]);

  // The try goes to the server once, when the draft ends (today's also marks the day done).
  useEffect(() => {
    if (!done || !draft || sentFor.current === id) return;
    sentFor.current = id;
    const moves = rescueMoves(draft);
    if (daily) {
      if (series)
        recordDay(
          series.winner === "user"
            ? `Rescued ${series.userWins}-${series.cpuWins}`
            : `Lost ${series.userWins}-${series.cpuWins}`,
        );
      writeCached(cacheKey, moves);
    }
    if (!user) return;
    setRating({ status: "sending" });
    void submitRescue(daily ? { day } : { puzzle: id }, moves).then((sent) => {
      if (sent.ok) {
        setCounted(sent.counted);
        setRating(sent.rating ? { status: "done", outcome: sent.rating } : { status: "failed", error: "not rated" });
      } else {
        setError(sent.error);
        setRating({ status: "failed", error: sent.error });
      }
      setBoardTick((t) => t + 1);
    });
  }, [daily, done, draft, id, cacheKey, user, day, series, recordDay]);

  return {
    reopened,
    puzzle,
    daily,
    day,
    draft: draft as DraftState | null,
    bid,
    pass,
    place,
    series,
    scores,
    counted,
    error,
    rating,
    /** Counts the tries sent, so the day board reloads once one is saved. */
    saves: boardTick,
    signedIn: !!user,
  };
}
