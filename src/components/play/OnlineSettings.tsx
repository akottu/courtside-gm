"use client";

import { useAuth } from "@/hooks/AuthContext";
import { onlineLobbyOf, type ModeInfo } from "@/domain/modes/catalog";
import GmName from "./GmName";
import OnlineLobbySeats from "./OnlineLobbySeats";
import OnlineOneOnOne from "./OnlineOneOnOne";

/**
 * New game's settings for an Online game: how the game is played, and for a 1v1 a way to open a game instead of joining
 * one; for a group mode, its open lobby filling up. Signed out: nothing but
 * the mode's note (the start button asks to sign in).
 */
export default function OnlineSettings({ mode }: { mode: ModeInfo }) {
  const { user } = useAuth();
  const lobby = onlineLobbyOf(mode.id);
  if (!user) return null;
  return (
    <div className="flex flex-col gap-3">
      {lobby ? <OnlineLobbySeats mode={lobby} /> : <OnlineOneOnOne mode={mode} />}
      <GmName prompt="Other players see you as" />
    </div>
  );
}
