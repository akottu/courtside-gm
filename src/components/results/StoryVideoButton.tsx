"use client";

import { useState } from "react";
import { trackShare } from "@/data/track";
import { poolDisplayInfo } from "@/domain/progression/poolUnlocks";
import type { Roster } from "@/domain/types";
import type { SeriesResult } from "@/domain/simulation/simulation";
import { recordStory, type StoryFile } from "./recordStory";

interface Props {
  roster: Roster;
  series: SeriesResult;
  teamScore: number;
  category: string;
  gmName: string;
  className?: string;
}

/**
 * Makes a short vertical video of this draft and series for a story or a TikTok.
 * Two taps: the first records it (about nine seconds), the second shares it.
 * Phones only open the share sheet straight from a tap, and the recording
 * takes longer than a tap counts for, so the share needs a tap of its own.
 */
export default function StoryVideoButton({ roster, series, teamScore, category, gmName, className = "" }: Props) {
  const [progress, setProgress] = useState<number | null>(null);
  const [made, setMade] = useState<StoryFile | null>(null);
  const [failed, setFailed] = useState(false);

  async function make() {
    setFailed(false);
    setProgress(0);
    try {
      const file = await recordStory(
        { roster, series, teamScore, poolName: poolDisplayInfo(category).name, gmName },
        setProgress,
      );
      if (file) setMade(file);
      else setFailed(true);
    } catch (err) {
      console.warn("[story] couldn't make the video:", err);
      setFailed(true);
    } finally {
      setProgress(null);
    }
  }

  async function share(story: StoryFile) {
    trackShare("video");
    const { file } = story;
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Courtside GM" });
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return; // closed the share sheet
        // Refused (not allowed here): save it instead.
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  const busy = progress !== null;
  const label = busy
    ? `Making your video… ${Math.round((progress ?? 0) * 100)}%`
    : made
      ? made.video
        ? "Share your video"
        : "Share your picture"
      : failed
        ? "Couldn't make the video. Try again"
        : "Make a video for your story";
  return (
    <button
      onClick={() => void (made ? share(made) : make())}
      disabled={busy}
      className={`rounded-xl border border-accent-line/50 bg-accent-fill/10 px-4 py-2.5 text-sm font-bold text-accent-soft transition hover:bg-accent-fill/20 disabled:opacity-80 ${className}`}
    >
      {label}
    </button>
  );
}
