"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import PlayerSilhouette from "@/components/PlayerSilhouette";
import { PoolLabel } from "@/components/TeamBadge";
import { card } from "@/components/ui";
import playersData from "@/data/players.json";
import { pollDay } from "@/lib/dailyPoll";
import { setupHref } from "@/lib/lastSetup";
import { isPoolUnlocked } from "@/lib/poolUnlocks";
import { allPoolIds, getPool } from "@/lib/pools";
import { getTier } from "@/lib/tiers";
import { useCoins } from "@/lib/useCoins";
import { useWins } from "@/lib/useWins";
import type { Player } from "@/lib/types";

/** Players good enough to feature. */
const STARS = (playersData as Player[]).filter((p) => p.rating >= 85);

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The day's featured player: one of the stars, the same for everyone. */
export function featuredPlayer(day: string): Player {
  return STARS[hash(`featured:${day}`) % STARS.length];
}

/**
 * Player of the day: a star picked by the date, the pools he's in, and a
 * button to draft from one you can play. Pools are found after mount (it's
 * a scan of every pool) so the first render stays light.
 */
export default function FeaturedPlayer() {
  const [day, setDay] = useState<string | null>(null);
  const [pools, setPools] = useState<string[]>([]);
  const { wins } = useWins();
  const { purchasedPools, unlockedPools } = useCoins();

  useEffect(() => setDay(pollDay()), []);
  const player = day ? featuredPlayer(day) : null;

  useEffect(() => {
    if (!player) return;
    setPools(allPoolIds().filter((id) => getPool(id).some((p) => p.id === player.id)));
  }, [player]);

  if (!player) return <div className={`${card} min-h-[148px] animate-pulse`} />;

  // A draft only deals out some of a pool, so offer the smallest pool he's in
  // that you can play: the best odds he comes up.
  const open = pools
    .filter((id) => isPoolUnlocked(id, wins, purchasedPools, unlockedPools))
    .sort((a, b) => getPool(a).length - getPool(b).length);
  const playPool = open[0] ?? null;
  const tier = getTier(player.rating);
  const rings = (player as Player & { rings?: number }).rings ?? 0;
  const facts = [
    player.positions.join("/"),
    player.era,
    player.teams.slice(0, 2).join(", "),
    rings ? `${rings} ring${rings === 1 ? "" : "s"}` : null,
  ].filter(Boolean);

  return (
    <section aria-labelledby="featured-h" className={`${card} flex min-w-0 flex-col gap-3 p-4 sm:p-5`}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="featured-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
          Player of the day
        </h2>
      </div>
      <div className="flex min-w-0 items-center gap-3.5">
        <PlayerSilhouette teams={player.teams} number={player.number} name={player.name} className="h-14 w-14" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xl font-extrabold text-white">{player.name}</p>
          <p className="truncate text-sm text-neutral-400">{facts.join(" · ")}</p>
        </div>
        <span className="font-mono text-3xl font-extrabold" style={{ color: tier.color }}>
          {player.rating}
        </span>
      </div>
      {player.accolades.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {player.accolades.slice(0, 4).map((a) => (
            <span key={a} className="rounded-full border border-amber-800/60 px-2 py-0.5 text-[11px] text-amber-300">
              {a}
            </span>
          ))}
        </div>
      )}
      {pools.length > 0 && (
        <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-400">
          <span className="font-semibold text-neutral-500">Find him in</span>
          {pools.slice(0, 3).map((id) => (
            <PoolLabel key={id} id={id} className="text-neutral-300" />
          ))}
          {pools.length > 3 && <span>+{pools.length - 3} more</span>}
        </p>
      )}
      {playPool && (
        <Link
          href={setupHref({ mode: "standard", category: playPool, difficulty: "starter" })}
          className="mt-auto inline-flex min-h-11 items-center justify-between gap-2 rounded-xl border border-neutral-700 px-3.5 text-sm font-semibold text-neutral-200 transition hover:border-neutral-500 hover:text-white"
        >
          <span>Play a pool he&rsquo;s in</span>
          <span className="truncate text-neutral-400">
            <PoolLabel id={playPool} />
          </span>
        </Link>
      )}
    </section>
  );
}
