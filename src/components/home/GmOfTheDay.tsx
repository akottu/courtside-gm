"use client";

import Link from "next/link";
import { useEffect } from "react";
import Avatar from "@/components/ui/Avatar";
import Icon from "@/components/ui/Icon";
import { card } from "@/components/ui";
import { supabase } from "@/data/supabase";
import { useCachedState } from "@/hooks/useCachedState";
import { easternDay, loadFeaturedGm, type FeaturedGm } from "@/data/homeLoaders";
import { useHomeNow, useHomeSeed } from "./HomeSeed";
import { COINS } from "@/domain/progression/coins";

type Gm = FeaturedGm;

/**
 * Featured GM: yesterday's standout. Most wins yesterday (Eastern), then
 * the better record, then the best team built. Winning yesterday's Daily
 * Draft is called out. The same for everyone all day, and it pays
 * COINS.FEATURED_GM (src/server/leaderboardPayouts payFeaturedGm).
 */
export default function GmOfTheDay({ className = "" }: { className?: string }) {
  const seed = useHomeSeed();
  const day = easternDay(useHomeNow());
  // The page arrives with it (or last visit's shows) while a fresh one loads.
  const [gm, setGm] = useCachedState<Gm | null>(
    `gotd:${day}`,
    seed && seed.day === day && seed.featured !== undefined ? seed.featured : undefined,
  );

  useEffect(() => {
    if (!supabase) {
      setGm(null);
      return;
    }
    let cancelled = false;
    void loadFeaturedGm(supabase).then((g) => {
      if (!cancelled) setGm(g);
    });
    return () => {
      cancelled = true;
    };
  }, [setGm]);

  if (gm === undefined) return <div className={`${card} min-h-[76px] animate-pulse ${className}`} />;

  // One slim row: who, their record yesterday, and the way to their profile.
  return (
    <section aria-labelledby="gotd-h" className={`${card} flex min-w-0 flex-col gap-1.5 px-4 py-3 ${className}`}>
      <h2
        id="gotd-h"
        className="flex items-baseline justify-between gap-2 text-3xs font-bold uppercase tracking-[0.16em] text-neutral-500"
      >
        <span className="truncate">Featured GM · yesterday&rsquo;s standout</span>
        <span className="shrink-0 font-bold normal-case tracking-normal text-brand-400">
          +{COINS.FEATURED_GM} coins
        </span>
      </h2>
      {gm === null ? (
        <p className="my-auto text-sm text-neutral-400">
          Nobody played yesterday. Win a few today and it could be you.
        </p>
      ) : (
        <Link
          href={`/profile/${gm.userId}`}
          className="group my-auto flex min-w-0 items-center gap-3 rounded-lg transition"
          title={[
            `Best team ${gm.best.toFixed(1)}`,
            gm.wonDaily ? "won the Daily Draft" : "",
            gm.streak > 1 ? `${gm.streak}-day streak` : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        >
          <Avatar name={gm.name} url={gm.avatarUrl} size={32} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-username text-[15px] text-white group-hover:text-brand-300">
              {gm.name}
            </span>
            {gm.title && (
              <span className="block truncate font-nickname text-3xs font-bold uppercase tracking-wide text-neutral-500">
                {gm.title}
              </span>
            )}
          </span>
          <span className="shrink-0 font-num text-xl font-extrabold text-brand-400">
            {gm.wins}-{gm.losses}
          </span>
          <Icon name="arrow_forward" className="shrink-0 text-neutral-500 group-hover:text-white" />
        </Link>
      )}
    </section>
  );
}
