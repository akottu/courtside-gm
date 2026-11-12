"use client";

import { useCallback, useMemo, useRef, useState } from "react";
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
  /** True while the AI request is in flight. */
  loading: boolean;
  /** Call this to request an AI-generated recap on demand. */
  fetchAI: () => void;
}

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
 * The locally generated template recap is returned immediately. AI recap
 * is only fetched when fetchAI() is called (on-demand via button).
 */
export function useSeriesRecap({ category, userRoster, cpuRoster, series }: RecapInputs): SeriesRecap {
  const template = useMemo(() => {
    if (!series || !userRoster || !cpuRoster) return "";
    return generateSeriesNarrative(series, userRoster, cpuRoster);
  }, [series, userRoster, cpuRoster]);

  const [aiText, setAiText] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  const [loading, setLoading] = useState(false);
  const attempted = useRef(false);

  const fetchAI = useCallback(() => {
    if (!series || !userRoster || !cpuRoster || !category) return;
    if (attempted.current) return;
    attempted.current = true;
    setLoading(true);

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
      .catch(() => {})
      .finally(() => {
        clearTimeout(timer);
        setSettled(true);
        setLoading(false);
      });
  }, [series, userRoster, cpuRoster, category]);

  return {
    text: aiText ?? template,
    source: aiText ? "ai" : "template",
    settled: aiText ? settled : true, // template is always settled
    loading,
    fetchAI,
  };
}
