"use client";

import Link from "next/link";
import Icon, { type IconName } from "@/components/ui/Icon";
import { card } from "@/components/ui";
import { COINS } from "@/domain/progression/coins";
import type { FeaturedGame as Game, FeaturedKind } from "@/domain/progression/featuredGames";
import { gameMode, isGameMode } from "@/domain/modes/modes";
import { categoryName } from "@/domain/simulation/stats";
import { useFeaturedGames } from "@/hooks/useWeeklyFeatures";

const KINDS: Record<FeaturedKind, { label: string; icon: IconName; why: (g: Game) => string }> = {
  closest: {
    label: "Closest series",
    icon: "balance",
    why: (g) => `${g.games} games, ${g.margin} points apart`,
  },
  upset: { label: "Biggest upset", icon: "trending_up", why: (g) => `+${g.gain} rating for the winner` },
  strongest: {
    label: "Strongest teams",
    icon: "bolt",
    why: (g) => `${g.winner.power.toFixed(1)} vs ${g.loser.power.toFixed(1)} team power`,
  },
};

const modeName = (id: string) => (isGameMode(id) ? gameMode(id).name : "Standard");

/**
 * Featured games: last week's best online games, one for closeness, one for an upset and one for team strength,
 * each a link to the game. Everyone who played one gets COINS.FEATURED_GAME once the week's closed.
 */
export default function FeaturedGame({ className = "" }: { className?: string }) {
  const featured = useFeaturedGames();
  if (featured === undefined) return <div className={`${card} min-h-[180px] animate-pulse ${className}`} />;
  const games = featured?.games ?? [];
  return (
    <section aria-labelledby="fgame-h" className={`${card} flex min-w-0 flex-col gap-1.5 px-4 py-3 ${className}`}>
      <h2
        id="fgame-h"
        className="flex items-baseline justify-between gap-2 text-3xs font-bold uppercase tracking-[0.16em] text-neutral-500"
      >
        <span className="truncate">Featured games · last week</span>
        <span className="shrink-0 font-bold normal-case tracking-normal text-brand-400">
          +{COINS.FEATURED_GAME} coins each
        </span>
      </h2>
      {games.length === 0 ? (
        <p className="flex flex-1 items-center gap-3 text-sm text-neutral-400">
          <Icon name="sports_esports" className="shrink-0 text-2xl text-neutral-600" />
          <span className="min-w-0">
            No online games last week. Play one this week and it could be featured, worth {COINS.FEATURED_GAME} coins.
          </span>
        </p>
      ) : (
        <ul className="-mx-1 flex flex-col">
          {games.map((g) => {
            const kind = KINDS[g.kind];
            return (
              <li key={g.kind}>
                <Link
                  href={`/game/${g.gameId}`}
                  className="group flex min-w-0 items-center gap-3 rounded-lg px-1 py-1.5 transition hover:bg-white/[0.03]"
                >
                  <Icon name={kind.icon} className="shrink-0 text-xl text-brand-400" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-3xs font-bold uppercase tracking-wide text-neutral-500">
                      {kind.label}
                    </span>
                    <span className="block truncate text-sm font-bold text-white group-hover:text-brand-300">
                      {g.winner.name} <span className="font-normal text-neutral-500">beat</span> {g.loser.name}
                    </span>
                    <span className="block truncate text-2xs text-neutral-500">
                      {kind.why(g)} · {modeName(g.mode)} · {categoryName(g.category)}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-lg font-extrabold text-brand-400">{g.seriesResult}</span>
                  <Icon name="arrow_forward" className="shrink-0 text-neutral-500 group-hover:text-white" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
