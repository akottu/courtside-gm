"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES } from "./categories";
import { generateSeriesNarrative } from "./narrative";
import { effectiveRating } from "./positionPenalty";
import { teamStrength } from "./simulation";
import type { SeriesResult } from "./simulation";
import { ROSTER_POSITIONS } from "./types";
import type { CategoryId, Roster } from "./types";

export type RecapSource = "ai" | "template";

export interface SeriesRecap {
  text: string;
  source: RecapSource;
  /**
   * False until the AI attempt has resolved one way or the other. Saving waits
   * on this so the recap stored in the database is the one actually displayed.
   */
  settled: boolean;
}

// Slightly longer than the route's own 15s model timeout, so the route always
// gets to answer (with a null recap) before the client gives up on it.
const CLIENT_TIMEOUT_MS = 18_000;

interface RecapInputs {
  category: CategoryId | string | null;
  userRoster: Roster | null;
  cpuRoster: Roster | null;
  series: SeriesResult | null;
}

function serializeForPrompt(roster: Roster) {
  return roster.flatMap((entry, slotIndex) =>
    entry
      ? [
          {
            name: entry.player.name,
            positionAssigned: ROSTER_POSITIONS[slotIndex],
            positions: entry.player.positions.join("/"),
            rating: entry.player.rating,
            effectiveRating: effectiveRating(entry.player.rating, entry.player.positions, slotIndex),
            paid: entry.paid,
          },
        ]
      : []
  );
}

/**
 * Produces the series recap shown on the results screen.
 *
 * The locally generated template recap is returned immediately so the screen
 * is never blank, then an AI recap is attempted in the background and swapped
 * in if it arrives. Every failure path — no API key, rate limit, timeout,
 * exhausted budget, a declined request — just leaves the template in place,
 * with nothing shown to the player.
 */
export function useSeriesRecap({ category, userRoster, cpuRoster, series }: RecapInputs): SeriesRecap {
  const template = useMemo(() => {
    if (!series || !userRoster || !cpuRoster) return "";
    return generateSeriesNarrative(series, userRoster, cpuRoster);
  }, [series, userRoster, cpuRoster]);

  const [aiText, setAiText] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  // One attempt per completed game, even under a double-invoked effect.
  const attempted = useRef(false);

  useEffect(() => {
    if (!series || !userRoster || !cpuRoster || !category) return;
    if (attempted.current) return;
    attempted.current = true;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

    const payload = {
      category: CATEGORIES.find((c) => c.id === category)?.name ?? category,
      userRoster: serializeForPrompt(userRoster),
      cpuRoster: serializeForPrompt(cpuRoster),
      games: series.games.map((g) => ({ game: g.game, userScore: g.userScore, cpuScore: g.cpuScore })),
      userWins: series.userWins,
      cpuWins: series.cpuWins,
      userAvg: Number(teamStrength(userRoster).toFixed(1)),
      cpuAvg: Number(teamStrength(cpuRoster).toFixed(1)),
    };

    fetch("/api/recap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { recap?: string | null } | null) => {
        const recap = typeof data?.recap === "string" ? data.recap.trim() : "";
        if (recap) setAiText(recap);
      })
      .catch(() => {
        // Silent by design — the template recap is already on screen.
      })
      .finally(() => {
        clearTimeout(timer);
        setSettled(true);
      });

    // Cleanup deliberately does NOT abort the request. React strict mode tears
    // an effect down and immediately re-runs it; with the one-attempt guard
    // above, aborting here would cancel the only call we ever make and the AI
    // recap would never arrive in development. The timeout still bounds it.
    return () => clearTimeout(timer);
  }, [series, userRoster, cpuRoster, category]);

  return {
    text: aiText ?? template,
    source: aiText ? "ai" : "template",
    settled,
  };
}
