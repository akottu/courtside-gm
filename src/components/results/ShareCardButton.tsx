"use client";

import { trackShare } from "@/data/track";
import { useState } from "react";
import { generateShareCard } from "./generateShareCard";
import { poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import type { Roster } from "@/domain/types";
import type { SeriesResult } from "@/domain/simulation/simulation";

interface Props {
  roster: Roster;
  series: SeriesResult;
  avgRating: number;
  category: string;
  playerName: string;
  className?: string;
}

export default function ShareCardButton({ roster, series, avgRating, category, playerName, className = "" }: Props) {
  const [generating, setGenerating] = useState(false);

  async function handleShare() {
    setGenerating(true);
    try {
      const poolInfo = poolDisplayInfo(category);
      const blob = await generateShareCard({
        roster,
        series,
        avgRating,
        poolName: poolInfo.name,
        playerName,
        category,
      });
      if (!blob) return;
      trackShare("card");

      const file = new File([blob], "courtside-gm-result.png", { type: "image/png" });

      // Try Web Share API first (mobile)
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Courtside GM",
          text: `${series.winner === "user" ? "Won" : "Lost"} ${series.userWins}-${series.cpuWins} on Courtside GM!`,
        });
      } else {
        // Fallback: download the image
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "courtside-gm-result.png";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      // User cancelled share — that's fine
      if ((err as Error)?.name !== "AbortError") {
        console.error("Share failed:", err);
      }
    } finally {
      setGenerating(false);
    }
  }

  return (
    <button
      onClick={() => void handleShare()}
      disabled={generating}
      className={`flex items-center justify-center gap-2 rounded-xl border border-accent-line/50 bg-accent-fill/10 px-4 py-2.5 text-sm font-bold text-accent-soft transition hover:bg-accent-fill/20 disabled:opacity-50 ${className}`}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <polyline points="21 15 16 10 5 21" />
      </svg>
      {generating ? "Making the picture…" : "Share a picture"}
    </button>
  );
}
