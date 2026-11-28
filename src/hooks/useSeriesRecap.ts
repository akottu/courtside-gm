"use client";

import type { RecapSource } from "@/domain/recap/recapShared";
import { useCallback, useMemo, useRef, useState } from "react";
import { CATEGORIES } from "@/domain/players/categories";
import { generateSeriesNarrative } from "@/domain/recap/narrative";
import { draftBoxScores } from "@/domain/simulation/draftBoxScores";
import { RECAP_FORMATS, recapFormatOf, recapPlayers } from "@/domain/recap/recapShared";
import { teamStrength } from "@/domain/simulation/simulation";
import type { SeriesResult } from "@/domain/simulation/simulation";
import type { CategoryId, Roster } from "@/domain/types";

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
  /** The team strengths the results page shows; without them, the standard 5-man formula. */
  strengths?: { user: number; cpu: number };
}

/**
 * Produces the series recap shown on the results screen.
 *
 * The locally generated template recap is returned immediately. AI recap
 * is only fetched when fetchAI() is called (on-demand via button).
 */
export function useSeriesRecap({ category, userRoster, cpuRoster, series, strengths }: RecapInputs): SeriesRecap {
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

    const format = recapFormatOf(userRoster);
    // A single game (Blacktop) sends its box score, so the recap can say who scored.
    const box = RECAP_FORMATS[format].single
      ? draftBoxScores({ userRoster, cpuRoster, rules: format }, series.games.slice(0, 1))[0]
      : null;
    const lines = (t: { lines: { name: string; pts: number; reb: number; ast: number }[] }) =>
      t.lines.map(({ name, pts, reb, ast }) => ({ name, pts, reb, ast }));
    const payload = {
      category: CATEGORIES.find((c) => c.id === category)?.name ?? category,
      userRoster: recapPlayers(userRoster),
      cpuRoster: recapPlayers(cpuRoster),
      ...(box ? { box: { user: lines(box.user), cpu: lines(box.cpu) } } : {}),
      games: series.games.map((g) => ({ game: g.game, userScore: g.userScore, cpuScore: g.cpuScore })),
      userWins: series.userWins,
      cpuWins: series.cpuWins,
      userAvg: Number((strengths?.user ?? teamStrength(userRoster)).toFixed(1)),
      cpuAvg: Number((strengths?.cpu ?? teamStrength(cpuRoster)).toFixed(1)),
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
  }, [series, userRoster, cpuRoster, category, strengths?.user, strengths?.cpu]);

  return {
    text: aiText ?? template,
    source: aiText ? "ai" : "template",
    settled: aiText ? settled : true, // template is always settled
    loading,
    fetchAI,
  };
}
