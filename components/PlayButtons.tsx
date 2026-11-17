"use client";

import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { useMyMatches } from "@/lib/matchClient";
import { useMyGroups } from "@/lib/groupClient";
import { isMyMove } from "@/lib/pvp";

const DOORS = [
  { href: "/play/cpu", title: "vs CPU", sub: "Draft against the computer", mode: "cpu" as const },
  { href: "/play/friends", title: "vs Friends", sub: "1v1 or group of up to 8", mode: "friends" as const },
  { href: "/play/online", title: "Online", sub: "Play other GMs", mode: "online" as const },
];

/**
 * Three play buttons with red notification badges showing "your turn" counts.
 * Friends badge = PvP 1v1 matches + private groups needing your action.
 * Online badge = public/open matches + groups needing your action.
 */
export default function PlayButtons() {
  const { user } = useAuth();
  const { matches } = useMyMatches(user?.id ?? null);
  const { groups } = useMyGroups(user?.id ?? null);

  // Count urgent games per mode
  let friendsUrgent = 0;
  let onlineUrgent = 0;

  if (user && matches) {
    for (const m of matches) {
      if (m.status === "active" && isMyMove(m, user.id)) {
        if (m.visibility === "public") onlineUrgent++;
        else friendsUrgent++;
      }
    }
  }
  if (user && groups) {
    for (const g of groups) {
      if (g.status === "active" && g.myMove) {
        if (g.visibility === "public") onlineUrgent++;
        else friendsUrgent++;
      }
    }
  }

  function badgeFor(mode: "cpu" | "friends" | "online"): number {
    if (mode === "friends") return friendsUrgent;
    if (mode === "online") return onlineUrgent;
    return 0;
  }

  const COMING_SOON = [
    { title: "Gauntlet", sub: "How far can you go?", emoji: "🔥" },
    { title: "Playoff Run", sub: "4 rounds to the chip", emoji: "🏆" },
    { title: "Career Mode", sub: "Build your legacy", emoji: "📈" },
    { title: "Ranked", sub: "Climb the ladder", emoji: "⚔️" },
  ];

  return (
    <section className="w-full space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {DOORS.map((d) => {
          const count = badgeFor(d.mode);
          return (
            <Link
              key={d.href}
              href={d.href}
              className="group relative flex flex-col items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-3.5 text-center transition hover:border-amber-500 hover:bg-neutral-900"
            >
              <span className="text-base font-extrabold text-white group-hover:text-amber-400">{d.title}</span>
              <span className="mt-0.5 text-[10px] leading-snug text-neutral-500">{d.sub}</span>
              {count > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow-lg shadow-red-500/30">
                  {count}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {COMING_SOON.map((item) => (
          <div
            key={item.title}
            className="flex flex-col items-center justify-center rounded-lg border border-dashed border-neutral-800 bg-neutral-950/40 px-2 py-2.5 text-center opacity-50"
          >
            <span className="text-sm">{item.emoji}</span>
            <span className="mt-0.5 text-[11px] font-bold text-neutral-500">{item.title}</span>
            <span className="text-[8px] font-semibold uppercase tracking-wider text-neutral-700">Coming soon</span>
          </div>
        ))}
      </div>
    </section>
  );
}
