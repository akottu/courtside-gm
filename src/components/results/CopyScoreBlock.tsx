"use client";

import { trackShare } from "@/data/track";
import Icon from "@/components/ui/Icon";
import { useState } from "react";
import type { SeriesResult } from "@/domain/simulation/simulation";
import type { Roster } from "@/domain/types";
import { teamStrength } from "@/domain/simulation/simulation";
import { categoryName } from "@/domain/simulation/stats";

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

interface CopyScoreBlockProps {
  series: SeriesResult;
  userRoster: Roster;
  category: string;
  /** For weekly challenge: rank position. */
  challengeRank?: number;
  /** For weekly challenge: the week id like "2026-W45". */
  challengeWeek?: string | null;
  /** For PvP: opponent name. */
  opponent?: string;
  className?: string;
}

function weekNumber(week: string): string {
  const match = week.match(/W(\d+)/);
  return match ? match[1] : week;
}

function ratingStars(avg: number): string {
  if (avg >= 90) return "⭐⭐⭐⭐⭐";
  if (avg >= 85) return "⭐⭐⭐⭐";
  if (avg >= 80) return "⭐⭐⭐";
  if (avg >= 75) return "⭐⭐";
  return "⭐";
}

function seriesEmoji(series: SeriesResult): string {
  return series.games.map((g) => (g.userWin ? "🟩" : "🟥")).join("");
}

export function buildScoreBlock({
  series,
  userRoster,
  category,
  challengeRank,
  challengeWeek,
  opponent,
}: CopyScoreBlockProps): string {
  const avg = teamStrength(userRoster);
  const won = series.winner === "user";
  const lines: string[] = [];

  if (challengeWeek) {
    lines.push(`🏀 Courtside GM — Weekly #${weekNumber(challengeWeek)}`);
  } else if (opponent && opponent !== "CPU") {
    lines.push(`🏀 Courtside GM — vs ${opponent}`);
  } else {
    lines.push("🏀 Courtside GM");
  }

  lines.push(`📊 ${categoryName(category)}`);
  lines.push(`${ratingStars(avg)} ${avg.toFixed(1)} team rating`);
  lines.push(`${won ? "🏆" : "💀"} ${won ? "Won" : "Lost"} ${series.userWins}-${series.cpuWins}`);

  if (challengeRank) {
    lines.push(`📍 ${ordinal(challengeRank)}`);
  }

  lines.push("");
  lines.push(seriesEmoji(series));
  lines.push("");
  lines.push("courtsidegm.com");

  return lines.join("\n");
}

export default function CopyScoreBlock(props: CopyScoreBlockProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const text = buildScoreBlock(props);
    try {
      await navigator.clipboard?.writeText(text);
      trackShare("score");
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copy this:", text);
    }
  }

  return (
    <button
      onClick={() => void copy()}
      className={`flex items-center gap-2 rounded-xl border border-neutral-700 bg-neutral-800/80 px-4 py-2.5 text-sm font-bold text-neutral-200 transition hover:border-amber-500/50 hover:bg-neutral-800 hover:text-amber-300 ${props.className ?? ""}`}
    >
      {copied ? (
        <>
          <Icon name="check" className="text-emerald-400" />
          <span className="text-emerald-400">Copied! Paste it anywhere</span>
        </>
      ) : (
        <>
          <Icon name="content_copy" />
          <span>Copy score</span>
        </>
      )}
    </button>
  );
}
