"use client";
import { useHoldRecap } from "@/hooks/recapLock";
import RatingResult from "./RatingResult";
import type { CpuRatingResult } from "@/domain/cpu/cpuRating";
import Icon from "@/components/ui/Icon";
import { announcePlayed } from "@/hooks/AchievementsContext";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/AuthContext";
import { fetchChallengeStandings, saveGameRecord, type ChallengeStandingRow } from "@/data/gameRecords";
import { buildGameRecord } from "@/domain/gameRecord";
import { supabase } from "@/data/supabase";
import { postAsUser } from "@/data/getAccessToken";
import { saveLastSetup } from "@/data/lastSetup";
import { parseDifficulty } from "@/domain/cpu/cpu";
import type { HistoryEntry } from "@/domain/draft/draft";
import type { SeriesResult } from "@/domain/simulation/simulation";
import type { Roster } from "@/domain/types";
import type { RecapSource } from "@/domain/recap/recapShared";
import CopyScoreBlock from "./CopyScoreBlock";
import ShareButton, { lineupIds } from "./ShareButton";

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

interface GameSaveIndicatorProps {
  category: string;
  userRoster: Roster;
  cpuRoster: Roster;
  history: HistoryEntry[];
  series: SeriesResult;
  recapText: string;
  recapSource: RecapSource;
  /** Saving holds until the recap is final, so we store what's on screen. */
  recapSettled: boolean;
  /** Set for a weekly challenge run, which also shows the player's standing. */
  challengeWeek?: string | null;
  /** The CPU level (for its rating; coins are the same at every level). */
  difficulty?: string;
  /** Set when this game is a tournament entry. */
  tournamentEntry?: boolean;
  /** Called with the saved game ID once the game is persisted. */
  onSaved?: (gameId: string) => void;
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * Saves the completed game as soon as the results screen mounts, for signed-in
 * users only, and reports what happened. There's no save button by design —
 * finishing the series is the save.
 */
export default function GameSaveIndicator(props: GameSaveIndicatorProps) {
  // The home page's Play button repeats this set-up (not a weekly challenge or tournament entry).
  useEffect(() => {
    if (props.challengeWeek || props.tournamentEntry) return;
    saveLastSetup({
      mode: "standard",
      category: props.category,
      difficulty: parseDifficulty(props.difficulty, "starter"),
    });
    // Once per finished game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { enabled, loading, user, signInWithGoogle } = useAuth();
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [standing, setStanding] = useState<{ rank: number; of: number; row: ChallengeStandingRow } | null>(null);
  const [coinsEarned, setCoinsEarned] = useState<{
    total: number;
    breakdown: { label: string; amount: number }[];
  } | null>(null);
  const [rating, setRating] = useState<CpuRatingResult | null>(null);

  // The payload is stable for the life of this screen but isn't referentially
  // stable across renders, so it's read through a ref to keep it out of the
  // effect's dependencies — this must run exactly once per completed game.
  const payloadRef = useRef(props);
  payloadRef.current = props;

  const save = useCallback(async (userId: string) => {
    if (!supabase) return;
    setStatus("saving");
    setMessage(null);
    const payload = payloadRef.current;
    const result = await saveGameRecord(
      supabase,
      buildGameRecord({
        userId,
        category: payload.category,
        userRoster: payload.userRoster,
        cpuRoster: payload.cpuRoster,
        history: payload.history,
        series: payload.series,
        recapText: payload.recapText,
        recapSource: payload.recapSource,
        challengeWeek: payload.challengeWeek ?? null,
      }),
    );
    if (result.ok) {
      payloadRef.current.onSaved?.(result.id);
      announcePlayed(); // new achievements show up as a toast
      // Fire-and-forget: email players this game pushed down the weekly standings.
      void postAsUser("/api/leaderboard-alert", {});
      // Coins, streak, missions and pool unlocks are all decided on the server.
      void postAsUser<{
        total: number;
        breakdown: { label: string; amount: number }[];
        rating?: CpuRatingResult | null;
      }>("/api/games/rewards", {
        gameId: result.id,
        flow: "cpu",
        difficulty: payload.difficulty,
      }).then((r) => {
        if (r.ok) {
          setCoinsEarned({ total: r.total, breakdown: r.breakdown });
          setRating(r.rating ?? null);
        }
        setStatus("saved");
      });
      // Fire-and-forget: enter tournament if this is a tournament game.
      if (payload.tournamentEntry) {
        const { getAccessToken } = await import("@/data/getAccessToken");
        const accessToken = await getAccessToken();
        if (accessToken) {
          void fetch("/api/tournament", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
            body: JSON.stringify({
              roster: payload.userRoster,
              teamRating: Number(
                (await import("@/domain/simulation/simulation")).teamStrength(payload.userRoster).toFixed(1),
              ),
            }),
          })
            .then(async (res) => {
              if (res.ok) setMessage("Entered this week's tournament!");
            })
            .catch(() => {});
        }
      }
      if (payload.challengeWeek) {
        const standings = await fetchChallengeStandings(supabase, payload.challengeWeek);
        if (standings.ok) {
          const rank = standings.rows.findIndex((r) => r.user_id === userId) + 1;
          if (rank > 0) setStanding({ rank, of: standings.rows.length, row: standings.rows[rank - 1] });
        }
      }
    } else {
      setStatus("error");
      setMessage(result.error);
    }
  }, []);

  // Set before the first await so a double-invoked effect (React strict mode
  // in development) can't insert the same game twice.
  const savedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!supabase || loading || !user) return;
    // Hold until the AI recap attempt has resolved — otherwise we'd store the
    // template recap while the screen goes on to show the AI one.
    if (!props.recapSettled) return;
    if (savedFor.current === user.id) return;
    savedFor.current = user.id;
    void save(user.id);
  }, [loading, user, save, props.recapSettled]);

  // The way out of the recap waits until the game, its coins and its rating are all in.
  useHoldRecap(enabled && (loading || (!!user && (status === "idle" || status === "saving"))));

  const retry = useCallback(() => {
    if (user) void save(user.id);
  }, [user, save]);

  if (!enabled) return null;

  const base = "flex flex-wrap items-center justify-center gap-2 text-center text-xs";

  if (loading) {
    return <div className={`${base} text-neutral-600`}>Checking your account&hellip;</div>;
  }

  if (!user) {
    return (
      <div className={`${base} text-neutral-500`}>
        <span>Sign in to save your games</span>
        <button
          onClick={() => void signInWithGoogle()}
          className="rounded-full border border-neutral-700 px-3 py-1 font-semibold text-neutral-300 transition hover:border-amber-500 hover:text-amber-400"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  if (status === "saving" || status === "idle") {
    return <div className={`${base} text-neutral-500`}>Saving game and adding up your coins&hellip;</div>;
  }

  if (status === "error") {
    return (
      <div className={`${base} text-red-400`}>
        <span>Couldn&rsquo;t save this game{message ? `: ${message}` : ""}</span>
        <button
          onClick={retry}
          className="rounded-full border border-red-500/40 px-3 py-1 font-semibold text-red-300 transition hover:border-red-400 hover:text-red-200"
        >
          Retry
        </button>
      </div>
    );
  }

  if (props.challengeWeek) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-1 rounded-2xl border border-amber-500/40 bg-amber-500/5 px-5 py-4 text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-400">Weekly Challenge</p>
        {standing ? (
          <>
            <p className="text-2xl font-extrabold text-white">{ordinal(standing.rank)}</p>
            <p className="text-xs text-neutral-400">
              Your best: {standing.row.user_won ? "win" : "loss"} {standing.row.series_result}, team{" "}
              {standing.row.team_rating.toFixed(1)} on try {standing.row.tries_to_best} &middot; {standing.row.attempts}{" "}
              {standing.row.attempts === 1 ? "try" : "tries"} total
            </p>
          </>
        ) : (
          <p className="text-sm text-emerald-400">&#10003; Run saved</p>
        )}
        {standing && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <CopyScoreBlock
              series={props.series}
              userRoster={props.userRoster}
              category={props.category}
              challengeWeek={props.challengeWeek}
              challengeRank={standing.rank}
            />
            <ShareButton
              label="Share my spot"
              params={{
                k: "challenge",
                r: standing.rank,
                s: `${standing.row.user_won ? "W" : "L"} ${standing.row.series_result}`,
                t: standing.row.team_rating.toFixed(1),
                c: props.category,
                // This run's lineup, but only if this run is the best one on the board.
                p: standing.row.tries_to_best === standing.row.attempts ? lineupIds(props.userRoster) : "",
              }}
              text={`${ordinal(standing.rank)} in this week's Courtside GM challenge. Same draft for everyone. Beat me:`}
            />
          </div>
        )}
        <Link
          href="/"
          className="mt-1 text-xs font-semibold text-neutral-400 underline-offset-2 hover:text-amber-400 hover:underline"
        >
          See standings
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1 text-center text-xs">
      <div className={`${base} text-emerald-400`}>
        <span>&#10003; Game saved to your profile</span>
        <Link
          href="/profile"
          className="font-semibold text-neutral-400 underline-offset-2 transition hover:text-amber-400 hover:underline"
        >
          View profile
        </Link>
      </div>
      {coinsEarned && coinsEarned.total > 0 && (
        <div className="flex items-center gap-1.5 text-amber-400">
          <span className="text-sm font-bold">+{coinsEarned.total}</span>
          <Icon name="toll" className="text-[11px] text-amber-400/60" />
          {coinsEarned.breakdown.length > 1 && (
            <span className="text-[10px] text-neutral-500">
              ({coinsEarned.breakdown.map((b) => `${b.label} +${b.amount}`).join(", ")})
            </span>
          )}
        </div>
      )}
      {rating && <RatingResult rating={rating} />}
    </div>
  );
}
