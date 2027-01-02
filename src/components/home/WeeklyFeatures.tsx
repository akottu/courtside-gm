"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import Icon from "@/components/ui/Icon";
import { COINS } from "@/domain/progression/coins";
import {
  GAME_CATEGORIES,
  GM_CATEGORIES,
  TEAM_CATEGORIES,
  type FeaturedPerson,
} from "@/domain/progression/weeklyFeatures";
import { useWeeklyFeatures } from "@/hooks/useWeeklyFeatures";
import { useHomeSeed } from "./HomeSeed";
import FeatureRotator, { ROTATE_MS } from "./FeatureRotator";

const surname = (name: string) => name.split(" ").slice(-1)[0] ?? name;
/** The five on the floor (a week saved before rosters left out Full GM's bench can hold all 13). */
const starters = <T extends { position: string }>(roster: T[]) =>
  roster
    .filter((r) => !/^(\d+th Man|Bench)$/.test(r.position))
    .slice(0, 5)
    .map((r) => ({ ...r, position: r.position.replace(/^Start /, "") }));
const nobody: FeaturedPerson = { name: "GM", avatarUrl: null, title: null };

/** A pick's category, over its main line. */
function Category({ children }: { children: string }) {
  return (
    <Eyebrow as="span" size="xs" className="block truncate text-neutral-500">
      {children}
    </Eyebrow>
  );
}

/**
 * Last week's features (src/domain/progression/weeklyFeatures): Featured GMs, teams and games, each card rotating
 * through its categories on its own. Everyone featured gets COINS.FEATURED a feature (the bots job pays it).
 */
export default function WeeklyFeatures({ className = "" }: { className?: string }) {
  const seed = useHomeSeed();
  const features = useWeeklyFeatures(seed?.features ?? null);
  if (features === undefined)
    return (
      <div className={`flex min-w-0 flex-col gap-3 ${className}`}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="min-h-[96px] flex-1 animate-pulse rounded-2xl bg-white/[0.03]" />
        ))}
      </div>
    );
  const who = (id: string | null) => (id && features?.people[id]) || nobody;
  const stagger = ROTATE_MS / 3;

  return (
    <div className={`flex min-w-0 flex-col gap-3 ${className}`}>
      <FeatureRotator
        id="feat-gms-h"
        label="Featured GMs · last week"
        coins={COINS.FEATURED}
        empty="Nobody yet. Win this week and you could be featured on Monday."
        className="md:flex-1"
        items={(features?.gms ?? []).map((p) => {
          const gm = who(p.userId);
          return {
            key: p.category,
            node: (
              <Link href={`/profile/${p.userId}`} className="group flex min-w-0 flex-col gap-1">
                <Category>{GM_CATEGORIES[p.category]}</Category>
                <span className="flex min-w-0 items-center gap-3">
                  <Avatar name={gm.name} url={gm.avatarUrl} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-username text-[15px] text-white group-hover:text-brand-300">
                      {gm.name}
                    </span>
                    <span className="block truncate text-2xs text-neutral-500">{p.detail}</span>
                  </span>
                  <span className="shrink-0 font-money text-lg font-bold text-brand-400">{p.stat}</span>
                  <Icon name="arrow_forward" className="shrink-0 text-neutral-500 group-hover:text-white" />
                </span>
              </Link>
            ),
          };
        })}
      />
      <FeatureRotator
        id="feat-teams-h"
        label="Featured teams · last week"
        coins={COINS.FEATURED}
        empty="No teams yet. Win with a team this week and it could be featured on Monday."
        className="md:flex-1"
        delayMs={stagger}
        items={(features?.teams ?? []).map((p) => {
          const gm = who(p.userId);
          return {
            key: p.category,
            node: (
              <Link href={`/game/${p.gameId}`} className="group flex min-w-0 flex-col gap-1">
                <Category>{TEAM_CATEGORIES[p.category]}</Category>
                <span className="flex min-w-0 items-center gap-3">
                  <Avatar name={gm.name} url={gm.avatarUrl} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-username text-[15px] text-white group-hover:text-brand-300">
                      {gm.name}
                    </span>
                    <span className="block truncate text-2xs text-neutral-500">
                      {p.detail}
                      {/* On wide screens the roster is one line here; on a phone it's the tiles below. */}
                      <span className="hidden md:inline">
                        {" "}
                        ·{" "}
                        {starters(p.roster)
                          .map((r) => surname(r.name))
                          .join(", ")}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 font-money text-lg font-bold text-brand-400">{p.stat}</span>
                  <Icon name="arrow_forward" className="shrink-0 text-neutral-500 group-hover:text-white" />
                </span>
                <ol className="grid grid-cols-5 gap-1.5 md:hidden">
                  {starters(p.roster).map((r) => (
                    <li
                      key={`${r.name}${r.position}`}
                      className="min-w-0 rounded-md bg-white/[0.04] px-1.5 py-1 text-center"
                    >
                      <span className="block font-badge text-4xs font-bold uppercase tracking-wide text-neutral-500">
                        {r.position}
                      </span>
                      <span className="block truncate font-player text-2xs text-white">{surname(r.name)}</span>
                    </li>
                  ))}
                </ol>
              </Link>
            ),
          };
        })}
      />
      <FeatureRotator
        id="feat-games-h"
        label="Featured games · last week"
        coins={COINS.FEATURED}
        empty="No online games yet. Play someone this week and your game could be featured on Monday."
        className="md:flex-1"
        delayMs={2 * stagger}
        items={(features?.games ?? []).map((p) => ({
          key: p.category,
          node: (
            <Link href={`/game/${p.gameId}`} className="group flex min-w-0 flex-col gap-1">
              <Category>{GAME_CATEGORIES[p.category]}</Category>
              <span className="flex min-w-0 items-center gap-3">
                <span className="min-w-0 flex-1">
                  {/* The two names in the username font, as the GM and team cards show theirs. */}
                  <span className="block truncate font-username text-[15px] text-white group-hover:text-brand-300">
                    {p.winner.name} <span className="font-sans text-sm text-neutral-500">beat</span> {p.loser.name}
                  </span>
                  <span className="block truncate text-2xs text-neutral-500">{p.detail}</span>
                </span>
                <span className="shrink-0 font-money text-lg font-bold text-brand-400">{p.seriesResult}</span>
                <Icon name="arrow_forward" className="shrink-0 text-neutral-500 group-hover:text-white" />
              </span>
            </Link>
          ),
        }))}
      />
    </div>
  );
}
