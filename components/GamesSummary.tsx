"use client";

import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { useMyMatches } from "@/lib/matchClient";
import { useMyGroups } from "@/lib/groupClient";

/**
 * Compact one-line summary of the user's games: "4 active · 9 completed"
 * with links. Replaces the full YourGames + OpenGamesAlert on the home page.
 * Renders nothing when signed out or no games exist.
 */
export default function GamesSummary() {
  const { user } = useAuth();
  const { matches } = useMyMatches(user?.id ?? null);
  const { groups } = useMyGroups(user?.id ?? null);

  if (!user || !matches || !groups) return null;

  const activeMatches = matches.filter((m) => m.status === "waiting" || m.status === "active");
  const activeGroups = groups.filter((g) => g.status === "waiting" || g.status === "active");
  const active = activeMatches.length + activeGroups.length;

  const doneMatches = matches.filter((m) => m.status === "done" || m.status === "forfeit");
  const doneGroups = groups.filter((g) => g.status === "done");
  const completed = doneMatches.length + doneGroups.length;

  if (active === 0 && completed === 0) return null;

  return (
    <div className="flex w-full items-center justify-center gap-3 text-xs text-neutral-500">
      {active > 0 && (
        <Link href="/play/online" className="font-semibold hover:text-amber-400 transition">
          {active} active game{active !== 1 ? "s" : ""}
        </Link>
      )}
      {active > 0 && completed > 0 && <span className="text-neutral-700">·</span>}
      {completed > 0 && (
        <Link href="/play/online" className="hover:text-neutral-300 transition">
          {completed} completed
        </Link>
      )}
    </div>
  );
}
