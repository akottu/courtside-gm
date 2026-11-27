"use client";

import Link from "next/link";
import Icon from "@/components/Icon";
import { modeInfo } from "@/components/home/modeInfo";
import { useAuth } from "@/lib/AuthContext";
import { useMyGroups } from "@/lib/groupClient";
import { useMyMatches } from "@/lib/matchClient";
import { isMyMove, matchMode, viewFor } from "@/lib/pvp";

interface Move {
  key: string;
  href: string;
  title: string;
  sub: string;
  mode: string;
  live: boolean;
  /** Online (public, rated) or a custom game with friends. */
  online: boolean;
}

/** Games waiting on you, counted for the badges. */
export function useYourMoves(): { moves: Move[]; online: number; custom: number } {
  const { user } = useAuth();
  const { matches } = useMyMatches(user?.id ?? null);
  const { groups } = useMyGroups(user?.id ?? null);
  const moves: Move[] = [];
  let online = 0;
  let custom = 0;
  if (!user) return { moves, online, custom };
  for (const m of matches ?? []) {
    if (m.status !== "active" || !isMyMove(m, user.id)) continue;
    const live = m.format === "live";
    const mode = matchMode(m);
    if (m.visibility === "public") online++;
    else custom++;
    moves.push({
      key: m.id,
      href: `/match/${m.id}`,
      title: `vs ${viewFor(m, user.id).opponentName} · ${modeInfo(mode).name}`,
      sub: live ? "Live now · your bid" : m.format === "sealed" ? "Your list is due" : "Async · your bid is due",
      mode,
      live,
      online: m.visibility === "public",
    });
  }
  for (const g of groups ?? []) {
    if (g.status !== "active" || !g.myMove) continue;
    if (g.visibility === "public") online++;
    else custom++;
    const cut = g.mode === "gauntlet";
    moves.push({
      key: g.id,
      href: `/group/${g.id}`,
      title: cut ? "The Cut · your round is up" : "Playoff Run · group draft",
      sub: cut ? "Play it before the round closes" : g.format === "sealed" ? "Your list is due" : "Your bid is due",
      mode: cut ? "cut" : "playoff-run",
      live: g.pace === "live",
      online: g.visibility === "public",
    });
  }
  moves.sort((a, b) => Number(b.live) - Number(a.live));
  return { moves, online, custom };
}

/** " (1 online, 1 custom)" when the games are a mix, so the count lines up with Online now's. */
function splitLabel(moves: Move[]): string {
  const online = moves.filter((m) => m.online).length;
  const custom = moves.length - online;
  return online > 0 && custom > 0 ? ` (${online} online, ${custom} custom)` : "";
}

/** The top of the page when a game is waiting on you. */
export default function YourMoveCard({ moves }: { moves: Move[] }) {
  if (moves.length === 0) return null;
  const top = moves[0];
  const info = modeInfo(top.mode);
  return (
    <section
      aria-labelledby="move-h"
      className="flex flex-wrap items-center gap-3 rounded-[18px] border border-red-500/40 bg-[#1a0b0b] p-4 sm:p-5"
    >
      <Icon name={info.icon} className="shrink-0 text-[28px]" style={{ color: info.color }} />
      <div className="min-w-0 flex-1">
        <h2 id="move-h" className="text-xs font-bold uppercase tracking-[0.16em] text-red-300">
          {top.live && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-red-500 align-middle" />}
          Your move{moves.length > 1 ? ` · ${moves.length} games${splitLabel(moves)}` : ""}
        </h2>
        <p className="mt-1 truncate text-lg font-extrabold text-white">{top.title}</p>
        <p className="text-sm text-neutral-300">{top.sub}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        {moves.length > 1 && (
          <Link
            href="/play/online"
            className="inline-flex min-h-12 items-center rounded-[14px] border border-neutral-700 px-4 text-sm font-semibold text-neutral-200 hover:border-neutral-500"
          >
            All {moves.length}
          </Link>
        )}
        <Link
          href={top.href}
          className="inline-flex min-h-12 items-center rounded-[14px] bg-red-500 px-5 text-[15px] font-extrabold text-white transition hover:bg-red-400"
        >
          Continue
        </Link>
      </div>
    </section>
  );
}
