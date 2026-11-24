"use client";

import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { useMyMatches } from "@/lib/matchClient";
import { useMyGroups, type GroupMatchRow } from "@/lib/groupClient";
import { isMyMove, viewFor, type MatchRow } from "@/lib/pvp";
import { categoryName } from "@/lib/stats";

interface UrgentItem {
  key: string;
  href: string;
  label: string;
  live: boolean;
}

function urgentDuel(m: MatchRow, userId: string): UrgentItem | null {
  if (m.status !== "active" || !isMyMove(m, userId)) return null;
  const opp = viewFor(m, userId).opponentName;
  const live = m.format === "live";
  return {
    key: m.id,
    href: `/match/${m.id}`,
    label: live ? `Live vs ${opp}` : `Your move vs ${opp}`,
    live,
  };
}

function urgentGroup(g: GroupMatchRow & { myMove: boolean }): UrgentItem | null {
  if (g.status !== "active" || !g.myMove) return null;
  const live = g.pace === "live";
  const cat = categoryName(g.category);
  return {
    key: g.id,
    href: `/group/${g.id}`,
    label: g.mode === "gauntlet" ? "Gauntlet round due" : live ? `Live: ${cat} group` : g.format === "sealed" ? `List due: ${cat}` : `Bid due: ${cat}`,
    live,
  };
}

/**
 * A single compact bar showing games where it's your turn.
 * Renders nothing when there are no urgent actions.
 */
export default function UrgentGames() {
  const { user } = useAuth();
  const { matches } = useMyMatches(user?.id ?? null);
  const { groups } = useMyGroups(user?.id ?? null);

  if (!user || !matches || !groups) return null;

  const items: UrgentItem[] = [
    ...matches.map((m) => urgentDuel(m, user.id)).filter(Boolean) as UrgentItem[],
    ...groups.map((g) => urgentGroup(g)).filter(Boolean) as UrgentItem[],
  ];

  if (items.length === 0) return null;

  return (
    <div className="flex w-full items-center gap-2 overflow-x-auto rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2">
      <span className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-amber-400">
        {items.length} your move
      </span>
      <div className="flex gap-1.5 overflow-x-auto">
        {items.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className="shrink-0 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-500/20"
          >
            {item.live && <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-red-500 align-middle" />}
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
