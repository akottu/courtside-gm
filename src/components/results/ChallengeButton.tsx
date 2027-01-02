"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/AuthContext";
import { FRIEND_HREF } from "@/domain/modes/catalog";

/**
 * Challenge a player (profiles and friends lists): opens New game with "a
 * friend" picked; Start carries them on as the opponent, so you choose the
 * mode, pool and pace. Sending it notifies them, and they accept or decline.
 */
export default function ChallengeButton({ targetId, size = "sm" }: { targetId: string; size?: "sm" | "md" }) {
  const { user } = useAuth();
  if (!user || user.id === targetId) return null;
  const sizeClasses = size === "md" ? "px-3.5 py-1.5 text-xs" : "px-2.5 py-1 text-2xs";
  return (
    <Link
      href={`${FRIEND_HREF}&challenge=${encodeURIComponent(targetId)}`}
      className={`rounded-lg bg-accent-fill/10 ${sizeClasses} font-bold text-accent transition hover:bg-accent-fill/20`}
    >
      Challenge
    </Link>
  );
}
