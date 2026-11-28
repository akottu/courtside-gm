"use client";

import Icon from "@/components/ui/Icon";
import Link from "next/link";
import AlternativeModes from "./AlternativeModes";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/AuthContext";
import { useMyMatches } from "@/hooks/matchClient";
import { useMyGroups } from "@/hooks/groupClient";
import { isMyMove } from "@/domain/pvp/pvp";
import { pickRandomPool } from "@/domain/players/randomPool";
import { usePendingChallenges } from "@/hooks/usePendingChallenges";

/**
 * Main play buttons: Quick Play (immediate CPU game), Custom Game (full setup),
 * Online (rated 1v1), then the alternative modes with per-mode standings.
 */
export default function PlayButtons() {
  const router = useRouter();
  const { user } = useAuth();
  const { matches } = useMyMatches(user?.id ?? null);
  const { groups } = useMyGroups(user?.id ?? null);
  // Challenges waiting on your answer count toward the Custom Game badge.
  const { challenges } = usePendingChallenges();

  // Count urgent games
  let customUrgent = 0;
  let onlineUrgent = 0;

  if (user && matches) {
    for (const m of matches) {
      if (m.status === "active" && isMyMove(m, user.id)) {
        if (m.visibility === "public") onlineUrgent++;
        else customUrgent++;
      }
    }
  }
  if (user && groups) {
    for (const g of groups) {
      if (g.status === "active" && g.myMove) {
        if (g.visibility === "public") onlineUrgent++;
        else customUrgent++;
      }
    }
  }

  customUrgent += challenges.length;

  function handleQuickPlay() {
    router.push(`/draft?category=${pickRandomPool()}`);
  }

  return (
    <section className="w-full space-y-3">
      {/* Quick Play — one click, immediate game */}
      <button
        onClick={handleQuickPlay}
        className="group flex w-full flex-col items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-4 text-center transition hover:border-amber-500 hover:bg-amber-500/20 active:scale-[0.98]"
      >
        <span className="text-xl font-extrabold text-amber-400 group-hover:text-amber-300">Quick Play</span>
        <span className="mt-0.5 text-[11px] text-neutral-500">Standard · random pool · vs CPU</span>
      </button>

      {/* Custom Game + Online */}
      <div className="grid grid-cols-2 gap-2">
        <Link
          href="/play/friends"
          className="group relative flex flex-col items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-3.5 text-center transition hover:border-amber-500 hover:bg-neutral-900"
        >
          <span className="text-base font-extrabold text-white group-hover:text-amber-400">Custom Game</span>
          <span className="mt-0.5 text-[10px] leading-snug text-neutral-500">Any mode · friends · CPU</span>
          {customUrgent > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow-lg shadow-red-500/30">
              {customUrgent}
            </span>
          )}
        </Link>
        <Link
          href="/play/online"
          className="group relative flex flex-col items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-3.5 text-center transition hover:border-amber-500 hover:bg-neutral-900"
        >
          <span className="text-base font-extrabold text-white group-hover:text-amber-400">Online</span>
          <span className="mt-0.5 text-[10px] leading-snug text-neutral-500">Rated · 1v1 or groups</span>
          {onlineUrgent > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow-lg shadow-red-500/30">
              {onlineUrgent}
            </span>
          )}
        </Link>
      </div>

      {/* vs CPU — browse pools */}
      <Link
        href="/play/cpu"
        className="group flex w-full items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-2.5 text-center transition hover:border-neutral-700 hover:text-neutral-300"
      >
        <span className="text-xs font-semibold text-neutral-500 group-hover:text-neutral-300">
          Browse all pools · vs CPU <Icon name="arrow_forward" />
        </span>
      </Link>

      {/* Alternative modes: tap a tile to see its standings */}
      <AlternativeModes />

      {/* Story Mode — coming soon */}
      <div className="flex w-full items-center justify-between rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-3">
        <div className="flex items-center gap-2">
          <Icon name="trending_up" />
          <span className="text-sm font-bold text-neutral-400">Story Mode</span>
        </div>
        <span className="rounded-full border border-neutral-700 px-3 py-1 text-[10px] font-bold text-neutral-500">
          Coming soon
        </span>
      </div>
    </section>
  );
}
