"use client";
import Icon from "@/components/Icon";
import { announcePlayed } from "@/lib/AchievementsContext";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { buildGameRecord, fetchChallengeStandings, saveGameRecord, type ChallengeStandingRow } from "@/lib/gameRecords";
import { gameCoins, COINS } from "@/lib/coins";
import { currentDay, currentWeek, getMissions, getWeeklyMissions, checkMissions, weekStartUtc } from "@/lib/missions";
import { checkPoolUnlocks } from "@/lib/poolUnlocks";
import { supabase } from "@/lib/supabase";
import { saveLastSetup } from "@/lib/lastSetup";
import { parseDifficulty } from "@/lib/cpu";
import type { GameRecord } from "@/lib/gameRecords";
import type { HistoryEntry } from "@/lib/draft";
import type { SeriesResult } from "@/lib/simulation";
import type { Roster } from "@/lib/types";
import type { RecapSource } from "@/lib/useSeriesRecap";
import CopyScoreBlock from "@/components/CopyScoreBlock";
import ShareButton, { lineupIds } from "@/components/ShareButton";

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
  /** CPU difficulty for coin multiplier. */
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
      setStatus("saved");
      announcePlayed(); // new achievements show up as a toast
      // Fire-and-forget: regenerate the player's AI title in the background.
      void fetch("/api/generate-title", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      }).catch(() => {});
      // Fire-and-forget: check if any leaderboard positions changed.
      void fetch("/api/leaderboard-alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      }).catch(() => {});
      // Fire-and-forget: update daily streak and award streak coins.
      void (async () => {
        try {
          // Check streak BEFORE updating (to see if this extends it)
          const { data: pre } = await supabase.from("profiles").select("streak_count").eq("id", userId).single();
          const hadStreak = ((pre?.streak_count as number) ?? 0) > 0;
          await supabase.rpc("update_daily_streak", { p_user_id: userId });
          // If they had a streak going and just extended it, award streak coins
          if (hadStreak) {
            const streakKey = `streak-coins-${currentDay()}`;
            if (!sessionStorage.getItem(streakKey)) {
              void Promise.resolve(supabase.rpc("award_coins", { amount: COINS.STREAK_DAY })).catch(() => {});
              try {
                sessionStorage.setItem(streakKey, "1");
              } catch {}
            }
          }
        } catch {}
      })();
      // Award coins for this game.
      const isPvp = false; // CPU game; PvP coin awards happen in their own save flows
      const coinResult = gameCoins({
        won: payload.series.winner === "user",
        isPvp,
        seriesResult:
          payload.series.winner === "user"
            ? `${payload.series.userWins}-${payload.series.cpuWins}`
            : `${payload.series.cpuWins}-${payload.series.userWins}`,
        difficulty: payload.difficulty,
      });
      setCoinsEarned(coinResult);
      void Promise.resolve(supabase.rpc("award_coins", { amount: coinResult.total })).catch(() => {});
      // Fire-and-forget: check missions and award coins for newly completed ones.
      void (async () => {
        try {
          const day = currentDay();
          const eastern = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
          const todayStart = new Date(eastern);
          todayStart.setHours(0, 0, 0, 0);
          const { data: todayGames } = await supabase
            .from("games")
            .select("*")
            .eq("user_id", userId)
            .gte("played_at", todayStart.toISOString());
          if (!todayGames) return;
          const missions = getMissions(day);
          const results = checkMissions(missions, todayGames as GameRecord[]);
          const completed = results.filter((r) => r.completed).length;
          // Check how many were completed before this game (stored in sessionStorage)
          const key = `missions-coins-${day}`;
          const prev = parseInt(sessionStorage.getItem(key) ?? "0", 10);
          if (completed > prev) {
            const newlyCompleted = completed - prev;
            let missionCoins = newlyCompleted * COINS.MISSION_COMPLETE;
            // All 3 done bonus
            if (completed === 3 && prev < 3) missionCoins += COINS.ALL_MISSIONS_BONUS;
            void Promise.resolve(supabase.rpc("award_coins", { amount: missionCoins })).catch(() => {});
            // Add to the displayed coin breakdown
            setCoinsEarned((c) =>
              c
                ? {
                    total: c.total + missionCoins,
                    breakdown: [
                      ...c.breakdown,
                      { label: `Mission${newlyCompleted > 1 ? "s" : ""}`, amount: missionCoins },
                    ],
                  }
                : c,
            );
          }
          try {
            sessionStorage.setItem(key, String(completed));
          } catch {}
        } catch {}
      })();
      // Fire-and-forget: check weekly missions and award coins for newly completed ones.
      void (async () => {
        try {
          const week = currentWeek();
          const weekStart = weekStartUtc();
          const { data: weekGames } = await supabase
            .from("games")
            .select("*")
            .eq("user_id", userId)
            .gte("played_at", weekStart.toISOString());
          if (!weekGames) return;
          const weeklyMissions = getWeeklyMissions(week);
          const weeklyResults = checkMissions(weeklyMissions, weekGames as GameRecord[]);
          const weeklyCompleted = weeklyResults.filter((r) => r.completed).length;
          const wKey = `weekly-missions-coins-${week}`;
          const wPrev = parseInt(sessionStorage.getItem(wKey) ?? "0", 10);
          if (weeklyCompleted > wPrev) {
            const newlyDone = weeklyCompleted - wPrev;
            let weeklyCoins = newlyDone * COINS.WEEKLY_MISSION_COMPLETE;
            if (weeklyCompleted === 3 && wPrev < 3) weeklyCoins += COINS.ALL_WEEKLY_MISSIONS_BONUS;
            void Promise.resolve(supabase.rpc("award_coins", { amount: weeklyCoins })).catch(() => {});
            setCoinsEarned((c) =>
              c
                ? {
                    total: c.total + weeklyCoins,
                    breakdown: [
                      ...c.breakdown,
                      { label: `Weekly${newlyDone > 1 ? " Missions" : " Mission"}`, amount: weeklyCoins },
                    ],
                  }
                : c,
            );
          }
          try {
            sessionStorage.setItem(wKey, String(weeklyCompleted));
          } catch {}
        } catch {}
      })();
      // Fire-and-forget: check roster-based pool unlocks on wins.
      if (payload.series.winner === "user") {
        const rosterPlayerIds = payload.userRoster.filter(Boolean).map((e) => e!.player.id);
        // Get current unlocked pools from profile
        const { data: profile } = await supabase.from("profiles").select("unlocked_pools").eq("id", userId).single();
        const alreadyUnlocked = (profile?.unlocked_pools as string[]) ?? [];
        const newPools = checkPoolUnlocks(rosterPlayerIds, alreadyUnlocked);
        if (newPools.length > 0) {
          void Promise.resolve(supabase.rpc("unlock_pools", { pool_ids: newPools })).catch(() => {});
        }
      }
      // Fire-and-forget: enter tournament if this is a tournament game.
      if (payload.tournamentEntry) {
        const { getAccessToken } = await import("@/lib/getAccessToken");
        const accessToken = await getAccessToken();
        if (accessToken) {
          void fetch("/api/tournament", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
            body: JSON.stringify({
              roster: payload.userRoster,
              teamRating: Number((await import("@/lib/simulation")).teamStrength(payload.userRoster).toFixed(1)),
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
    return <div className={`${base} text-neutral-500`}>Saving game&hellip;</div>;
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
    </div>
  );
}
