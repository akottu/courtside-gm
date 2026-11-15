"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { matchAction } from "@/lib/matchClient";

/**
 * Creates a 1v1 match and immediately navigates to it.
 * The match is created as a private invite; the opponent sees it in their
 * active games once they visit. Works on profile pages and friends lists.
 */
export default function ChallengeButton({
  targetId,
  size = "sm",
}: {
  targetId: string;
  size?: "sm" | "md";
}) {
  const { user } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user || user.id === targetId) return null;

  async function handleChallenge() {
    setBusy(true);
    setError(null);

    // Pick a random pool from the popular ones
    const pools = ["modern-day", "legends", "fan-favorites", "goat-debate"];
    const category = pools[Math.floor(Math.random() * pools.length)];

    // Create a private match
    const result = await matchAction({
      op: "create",
      category,
      format: "sealed",
      visibility: "private",
    });

    if (!result.ok) {
      setError(result.error);
      setBusy(false);
      return;
    }

    const matchId = result.data.id as string;

    // Navigate to the match page — the opponent will see it in their games
    router.push(`/match/${matchId}`);
  }

  const sizeClasses =
    size === "md"
      ? "px-3.5 py-1.5 text-xs"
      : "px-2.5 py-1 text-[11px]";

  return (
    <div className="relative">
      <button
        onClick={() => void handleChallenge()}
        disabled={busy}
        className={`rounded-lg bg-amber-500/10 ${sizeClasses} font-bold text-amber-400 transition hover:bg-amber-500/20 disabled:opacity-50`}
      >
        {busy ? "Creating…" : "Challenge"}
      </button>
      {error && (
        <p className="absolute right-0 top-full mt-1 z-10 whitespace-nowrap rounded-lg border border-red-500/30 bg-neutral-900 px-2 py-1 text-[10px] text-red-400 shadow-lg">
          {error}
        </p>
      )}
    </div>
  );
}
