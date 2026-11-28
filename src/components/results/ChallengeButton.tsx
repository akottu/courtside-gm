"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/AuthContext";

/**
 * Challenge a player (profiles and friends lists): opens Custom Game with
 * them already picked as the opponent, so you choose the mode, pool and
 * pace. Sending it notifies them, and they accept or decline.
 */
export default function ChallengeButton({ targetId, size = "sm" }: { targetId: string; size?: "sm" | "md" }) {
  const { user } = useAuth();
  if (!user || user.id === targetId) return null;
  const sizeClasses = size === "md" ? "px-3.5 py-1.5 text-xs" : "px-2.5 py-1 text-[11px]";
  return (
    <Link
      href={`/play/friends?challenge=${encodeURIComponent(targetId)}`}
      className={`rounded-lg bg-amber-500/10 ${sizeClasses} font-bold text-amber-400 transition hover:bg-amber-500/20`}
    >
      Challenge
    </Link>
  );
}
