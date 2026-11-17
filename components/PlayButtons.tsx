"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { useMyMatches } from "@/lib/matchClient";
import { useMyGroups } from "@/lib/groupClient";
import { isMyMove } from "@/lib/pvp";

/**
 * Main play buttons: Quick Play (immediate CPU game), Custom Game (full setup),
 * Online (rated 1v1). Plus coming soon modes.
 */
export default function PlayButtons() {
  const router = useRouter();
  const { user } = useAuth();
  const { matches } = useMyMatches(user?.id ?? null);
  const { groups } = useMyGroups(user?.id ?? null);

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

  function handleQuickPlay() {
    // Pick a random popular pool and go straight to drafting
    const pools = ["modern-day", "hall-of-fame", "fan-favorites", "all-stars", "champions", "goat-debate"];
    const pool = pools[Math.floor(Math.random() * pools.length)];
    router.push(`/draft?category=${pool}`);
  }

  const ACTIVE_MODES = [
    { title: "Blacktop", emoji: "🏀", href: "/blacktop?category=modern-day" },
    { title: "Full GM", emoji: "📋", href: "/full-gm?category=modern-day" },
    { title: "Gauntlet", emoji: "🔥", href: "/gauntlet" },
    { title: "Playoff", emoji: "🏆", href: "/playoff-run" },
    { title: "Mystery", emoji: "❓", href: "/mystery?category=modern-day" },
  ];

  const COMING_SOON = [
    { title: "Career", emoji: "📈" },
  ];

  return (
    <section className="w-full space-y-3">
      {/* Quick Play — one click, immediate game */}
      <button
        onClick={handleQuickPlay}
        className="group flex w-full flex-col items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-4 text-center transition hover:border-amber-500 hover:bg-amber-500/20 active:scale-[0.98]"
      >
        <span className="text-xl font-extrabold text-amber-400 group-hover:text-amber-300">Quick Play</span>
        <span className="mt-0.5 text-[11px] text-neutral-500">Random pool · vs CPU · instant game</span>
      </button>

      {/* Custom Game + Online */}
      <div className="grid grid-cols-2 gap-2">
        <Link
          href="/play/friends"
          className="group relative flex flex-col items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-3.5 text-center transition hover:border-amber-500 hover:bg-neutral-900"
        >
          <span className="text-base font-extrabold text-white group-hover:text-amber-400">Custom Game</span>
          <span className="mt-0.5 text-[10px] leading-snug text-neutral-500">Friends · CPU · Groups</span>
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
          <span className="mt-0.5 text-[10px] leading-snug text-neutral-500">Rated 1v1 · Modern Day</span>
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
        <span className="text-xs font-semibold text-neutral-500 group-hover:text-neutral-300">Browse all pools · vs CPU →</span>
      </Link>

      {/* Mode tiles: active + coming soon */}
      <div className="grid grid-cols-6 gap-1">
        {ACTIVE_MODES.map((item) => (
          <Link
            key={item.title}
            href={item.href}
            className="flex flex-col items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/5 px-1 py-2 text-center transition hover:border-amber-500 hover:bg-amber-500/10"
          >
            <span className="text-xs">{item.emoji}</span>
            <span className="mt-0.5 text-[9px] font-bold leading-tight text-amber-400">{item.title}</span>
          </Link>
        ))}
        {COMING_SOON.map((item) => (
          <div
            key={item.title}
            className="flex flex-col items-center justify-center rounded-lg border border-dashed border-neutral-800 bg-neutral-950/40 px-1 py-2 text-center opacity-40"
          >
            <span className="text-xs">{item.emoji}</span>
            <span className="mt-0.5 text-[9px] font-bold leading-tight text-neutral-600">{item.title}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
