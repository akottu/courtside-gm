"use client";

import { useAuth } from "@/hooks/AuthContext";
import type { ModeRatingRow } from "@/hooks/useModeRatings";
import { onlineLobbyOf, onlineRatingFormat, type ModeInfo } from "@/domain/modes/catalog";
import GmName from "./GmName";
import OnlineLobbySeats from "./OnlineLobbySeats";
import OnlineOneOnOne from "./OnlineOneOnOne";

/**
 * New game's settings for an Online game: the player's rating in the mode, how
 * the game is played, and for a 1v1 a way to open a game instead of joining
 * one; for a group mode, its open lobby filling up. Signed out: nothing but
 * the mode's note (the start button asks to sign in).
 */
export default function OnlineSettings({ mode, ratings }: { mode: ModeInfo; ratings: ModeRatingRow[] | null }) {
  const { user } = useAuth();
  const lobby = onlineLobbyOf(mode.id);
  if (!user) return null;
  const rating = ratings?.find((r) => r.format === onlineRatingFormat(mode.id));
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-baseline justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-900/40 px-3 py-2">
        <span className="text-xs font-semibold text-neutral-400">Your {mode.name} rating</span>
        {ratings === null ? (
          <span className="h-4 w-10 animate-pulse rounded bg-neutral-800" />
        ) : rating ? (
          <span className="font-mono text-base font-bold text-teal-300">
            {rating.rating}
            <span className="ml-1.5 font-sans text-2xs font-semibold text-neutral-500">
              {rating.wins}–{rating.losses}
            </span>
          </span>
        ) : (
          <span className="text-xs text-neutral-500">Not rated yet</span>
        )}
      </p>
      {lobby ? <OnlineLobbySeats mode={lobby} /> : <OnlineOneOnOne mode={mode} />}
      <GmName prompt="Other players see you as" />
    </div>
  );
}
