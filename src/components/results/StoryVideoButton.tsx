"use client";

import { useState } from "react";
import { trackShare } from "@/data/track";
import { poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import type { Roster } from "@/domain/types";
import type { SeriesResult } from "@/domain/simulation/simulation";
import { recordStory } from "./recordStory";

interface Props {
  roster: Roster;
  series: SeriesResult;
  teamScore: number;
  category: string;
  gmName: string;
}

/**
 * Makes a short vertical video of this draft and series for a story or a TikTok,
 * then opens the share sheet (phones) or saves the file (desktop).
 */
export default function StoryVideoButton({ roster, series, teamScore, category, gmName }: Props) {
  const [progress, setProgress] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  async function handleClick() {
    setFailed(false);
    setProgress(0);
    try {
      const made = await recordStory(
        { roster, series, teamScore, poolName: poolDisplayInfo(category).name, gmName },
        setProgress,
      );
      if (!made) {
        setFailed(true);
        return;
      }
      trackShare("video");
      const { file } = made;
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Courtside GM" });
      } else {
        const url = URL.createObjectURL(file);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      // Closing the share sheet throws AbortError: nothing went wrong.
      if ((err as Error)?.name !== "AbortError") setFailed(true);
    } finally {
      setProgress(null);
    }
  }

  const busy = progress !== null;
  return (
    <button
      onClick={() => void handleClick()}
      disabled={busy}
      className="rounded-xl border border-brand-500/50 bg-brand-500/10 px-4 py-2.5 text-sm font-bold text-brand-300 transition hover:bg-brand-500/20 disabled:opacity-80"
    >
      {busy
        ? `Making your video… ${Math.round((progress ?? 0) * 100)}%`
        : failed
          ? "Couldn't make the video. Try again"
          : "Save video for your story"}
    </button>
  );
}
