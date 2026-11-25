"use client";

import Icon from "@/components/Icon";
import { useStreak } from "@/lib/useStreak";
import { useAuth } from "@/lib/AuthContext";

/**
 * Displays the user's daily streak as a compact badge.
 * Shows on homepage and profile.
 */
export default function DailyStreak({ size = "normal" }: { size?: "normal" | "compact" }) {
  const { user } = useAuth();
  const { streak, bestStreak, loading } = useStreak();

  if (!user || loading) return null;
  if (streak === 0 && bestStreak === 0) return null;

  if (size === "compact") {
    if (streak === 0) return null;
    return (
      <div className="flex items-center gap-1.5 rounded-full border border-amber-500/20 bg-amber-500/5 px-2.5 py-1">
        <Icon name="local_fire_department" className="text-sm text-amber-400" />
        <span className="text-xs font-bold text-amber-400">{streak}</span>
      </div>
    );
  }

  return (
    <div className="w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon name="local_fire_department" className="text-lg text-amber-400" />
          <div>
            <p className="text-sm font-bold text-white">
              {streak > 0 ? (
                <>
                  <span className="text-amber-400">{streak}</span> day streak
                </>
              ) : (
                <span className="text-neutral-500">No active streak</span>
              )}
            </p>
            {bestStreak > 0 && (
              <p className="text-[11px] text-neutral-500">
                Best: {bestStreak} day{bestStreak !== 1 ? "s" : ""}
              </p>
            )}
          </div>
        </div>
        {streak > 0 && (
          <div className="flex gap-0.5">
            {Array.from({ length: Math.min(streak, 7) }).map((_, i) => (
              <div
                key={i}
                className="h-5 w-1.5 rounded-full bg-amber-500"
                style={{ opacity: 0.4 + (i / 7) * 0.6 }}
              />
            ))}
          </div>
        )}
      </div>
      {streak === 0 && (
        <p className="mt-1 text-[11px] text-neutral-600">Play a game today to start a new streak!</p>
      )}
    </div>
  );
}
