"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useGame } from "@/lib/GameContext";
import { generateSeriesNarrative } from "@/lib/narrative";
import { buildRecapRequest } from "@/lib/recap";
import { teamStrength } from "@/lib/simulation";
import PlayerCard from "@/components/PlayerCard";
import SeriesResult, { type RecapSource } from "@/components/SeriesResult";

// How long to wait for the AI recap before showing the built-in one.
const AI_RECAP_TIMEOUT_MS = 12_000;

export default function ResultsPage() {
  const router = useRouter();
  const { draft, series, resetGame } = useGame();
  const [aiRecap, setAiRecap] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<"loading" | "done" | "failed">("loading");

  useEffect(() => {
    if (!draft || !series) router.replace("/");
  }, [draft, series, router]);

  // Template recap: always available instantly, used as the fallback.
  const templateNarrative = useMemo(() => {
    if (!draft || !series) return "";
    return generateSeriesNarrative(series, draft.userRoster, draft.cpuRoster);
  }, [draft, series]);

  useEffect(() => {
    if (!draft || !series) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_RECAP_TIMEOUT_MS);
    setAiRecap(null);
    setAiStatus("loading");

    fetch("/api/recap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildRecapRequest(series, draft.userRoster, draft.cpuRoster)),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (res.ok) return res.json();
        const body = await res.json().catch(() => ({}));
        throw new Error(`HTTP ${res.status}${body.reason ? ` (${body.reason})` : ""}`);
      })
      .then((data: { recap?: string }) => {
        if (!data.recap) throw new Error("No recap in response");
        setAiRecap(data.recap);
        setAiStatus("done");
      })
      .catch((err) => {
        if (controller.signal.aborted && controller.signal.reason === "unmount") return;
        console.warn("AI recap unavailable, using the built-in recap:", err);
        setAiStatus("failed");
      })
      .finally(() => clearTimeout(timer));

    return () => {
      clearTimeout(timer);
      controller.abort("unmount");
    };
  }, [draft, series]);

  const recapSource: RecapSource = aiStatus === "loading" ? "loading" : aiRecap ? "ai" : "template";
  const narrative = recapSource === "ai" ? aiRecap ?? "" : templateNarrative;

  if (!draft || !series) return null;
  const category = draft.category;

  function handlePlayAgain() {
    resetGame();
    router.push(`/draft?category=${category}`);
  }

  function handleHome() {
    resetGame();
    router.push("/");
  }

  const userAvg = teamStrength(draft.userRoster);
  const cpuAvg = teamStrength(draft.cpuRoster);

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-10 px-4 py-10">
      <div>
        <h1 className="text-center text-2xl font-extrabold text-white">Final Lineups</h1>
        <div className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-2">
          <div>
            <h2 className="mb-3 text-center text-sm font-semibold uppercase tracking-wide text-amber-400">
              Your Squad &mdash; Avg: {userAvg.toFixed(1)}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
              {draft.userRoster.map((entry, i) =>
                entry ? (
                  <PlayerCard
                    key={i}
                    player={entry.player}
                    showRating
                    yourBid={entry.userBid}
                    opponentBid={entry.cpuBid}
                    slotIndex={i}
                    size="md"
                  />
                ) : null
              )}
            </div>
          </div>
          <div>
            <h2 className="mb-3 text-center text-sm font-semibold uppercase tracking-wide text-neutral-400">
              CPU Squad &mdash; Avg: {cpuAvg.toFixed(1)}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
              {draft.cpuRoster.map((entry, i) =>
                entry ? (
                  <PlayerCard
                    key={i}
                    player={entry.player}
                    showRating
                    yourBid={entry.userBid}
                    opponentBid={entry.cpuBid}
                    slotIndex={i}
                    size="md"
                  />
                ) : null
              )}
            </div>
          </div>
        </div>
      </div>

      <div>
        <h2 className="mb-4 text-center text-2xl font-extrabold text-white">7-Game Series</h2>
        <SeriesResult series={series} narrative={narrative} recapSource={recapSource} />
      </div>

      <div className="mx-auto flex w-full max-w-xs gap-3">
        <button
          onClick={handleHome}
          className="w-1/3 rounded-xl border border-neutral-700 bg-neutral-800 py-3 font-bold text-neutral-300 transition hover:bg-neutral-700 active:scale-[0.98]"
        >
          Home
        </button>
        <button
          onClick={handlePlayAgain}
          className="w-2/3 rounded-xl bg-amber-500 py-3 font-bold text-black transition hover:bg-amber-400 active:scale-[0.98]"
        >
          Play Again
        </button>
      </div>
    </main>
  );
}
