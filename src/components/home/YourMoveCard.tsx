"use client";

import Link from "next/link";
import Icon from "@/components/ui/Icon";
import { modeInfo } from "./modeInfo";
import { useAuth } from "@/hooks/AuthContext";
import { useMyGroups } from "@/hooks/groupClient";
import { useMyMatches } from "@/hooks/matchClient";
import { isMyMove, matchMode, viewFor } from "@/domain/pvp/pvp";
import { useCachedState } from "@/hooks/useCachedState";
import { ONLINE_HREF } from "@/domain/modes/catalog";
import Eyebrow from "@/components/kit/Eyebrow";

interface Move {
  key: string;
  href: string;
  title: string;
  sub: string;
  mode: string;
  live: boolean;
}

/**
 * Games waiting on you, counted for the badges. Every game against people is
 * an online game, whether it was found in the queue or set up as a custom game.
 */
export function useYourMoves(): { moves: Move[]; online: number } {
  const { user } = useAuth();
  const { matches } = useMyMatches(user?.id ?? null, { activeOnly: true });
  const { groups } = useMyGroups(user?.id ?? null, { activeOnly: true });
  // Until both lists are in, show the moves from last visit, so the banner
  // doesn't pop in and push the page down.
  const [remembered, remember] = useCachedState<Move[]>(user ? `moves:${user.id}` : null);
  const ready = matches !== null && groups !== null;
  const moves: Move[] = [];
  if (!user) return { moves, online: 0 };
  if (!ready) return { moves: remembered ?? [], online: (remembered ?? []).length };
  for (const m of matches ?? []) {
    if (m.status !== "active" || !isMyMove(m, user.id)) continue;
    const live = m.format === "live";
    const mode = matchMode(m);
    moves.push({
      key: m.id,
      href: `/match/${m.id}`,
      title: `vs ${viewFor(m, user.id).opponentName} · ${modeInfo(mode).name}`,
      sub: live ? "Live now · your bid" : m.format === "sealed" ? "Your list is due" : "Your bid is due",
      mode,
      live,
    });
  }
  for (const g of groups ?? []) {
    if (g.status !== "active" || !g.myMove) continue;
    const cut = g.mode === "gauntlet";
    moves.push({
      key: g.id,
      href: `/group/${g.id}`,
      title: cut
        ? "The Cut · your round is up"
        : g.mode === "sealed-list"
          ? "Sealed List · group draft"
          : g.mode === "read-the-room"
            ? "Read the Room · group draft"
            : g.mode === "tag-team"
              ? "Tag Team · your team's bid"
              : "Playoff Run · group draft",
      sub: cut ? "Play it before the round closes" : g.format === "sealed" ? "Your list is due" : "Your bid is due",
      mode: cut
        ? "cut"
        : g.mode === "sealed-list" || g.mode === "read-the-room" || g.mode === "tag-team"
          ? g.mode
          : "playoff-run",
      live: g.pace === "live",
    });
  }
  moves.sort((a, b) => Number(b.live) - Number(a.live));
  if (JSON.stringify(moves) !== JSON.stringify(remembered)) queueMicrotask(() => remember(moves));
  return { moves, online: moves.length };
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
        <Eyebrow as="h2" id="move-h" className="text-red-300">
          {top.live && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-red-500 align-middle" />}
          Your move{moves.length > 1 ? ` · ${moves.length} games` : ""}
        </Eyebrow>
        <p className="mt-1 truncate text-lg font-extrabold text-white">{top.title}</p>
        <p className="text-sm text-neutral-300">{top.sub}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        {moves.length > 1 && (
          <Link
            href={ONLINE_HREF}
            className="font-button inline-flex min-h-12 items-center rounded-[14px] border border-neutral-700 px-4 text-sm font-semibold text-neutral-200 hover:border-neutral-500"
          >
            All {moves.length}
          </Link>
        )}
        <Link
          href={top.href}
          className="font-button inline-flex min-h-12 items-center rounded-[14px] bg-red-500 px-5 text-[15px] font-extrabold text-white transition hover:bg-red-400"
        >
          Continue
        </Link>
      </div>
    </section>
  );
}
