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

type Gm = FeaturedGm;

/**
 * Featured GM: yesterday's standout. Most wins yesterday (Eastern), then
 * the better record, then the best team built. Winning yesterday's Daily
 * Draft is called out. The same for everyone all day.
 */
export default function GmOfTheDay() {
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

  if (gm === undefined) return <div className={`${card} min-h-[148px] animate-pulse`} />;

  return (
    <section aria-labelledby="gotd-h" className={`${card} flex min-w-0 flex-col gap-3 p-4 sm:p-5`}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="gotd-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
          Featured GM
        </h2>
        <span className="text-xs text-neutral-500">yesterday&rsquo;s standout</span>
      </div>
      {gm === null ? (
        <p className="text-sm text-neutral-400">Nobody played yesterday. Win a few today and it could be you.</p>
      ) : (
        <>
          <div className="flex min-w-0 items-center gap-3.5">
            <Avatar name={gm.name} url={gm.avatarUrl} size={56} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xl font-extrabold text-white">{gm.name}</p>
              {gm.title && (
                <p className="truncate text-xs font-bold uppercase tracking-wide text-neutral-500">{gm.title}</p>
              )}
            </div>
            <span className="text-right">
              <span className="block font-mono text-3xl font-extrabold text-brand-400">
                {gm.wins}-{gm.losses}
              </span>
              <span className="text-2xs text-neutral-500">yesterday</span>
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-full border border-neutral-700 px-2 py-0.5 text-2xs text-neutral-300">
              Best team {gm.best.toFixed(1)}
            </span>
            {gm.wonDaily && (
              <span className="rounded-full border border-emerald-800 px-2 py-0.5 text-2xs text-emerald-300">
                Won the Daily Draft
              </span>
            )}
            {gm.streak > 1 && (
              <span className="rounded-full border border-brand-800/60 px-2 py-0.5 text-2xs text-brand-300">
                <Icon name="local_fire_department" /> {gm.streak}-day streak
              </span>
            )}
          </div>
          <Link
            href={`/profile/${gm.userId}`}
            className="mt-auto inline-flex min-h-11 items-center justify-between gap-2 rounded-xl border border-neutral-700 px-3.5 text-sm font-semibold text-neutral-200 transition hover:border-neutral-500 hover:text-white"
          >
            See their profile <Icon name="arrow_forward" />
          </Link>
        </>
      )}
    </section>
  );
}
