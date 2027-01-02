"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { useMemo, useState } from "react";
import Icon from "@/components/ui/Icon";
import JerseyArt from "@/components/ui/JerseyArt";
import { AVATAR_JERSEYS, jerseyAvatarValue, jerseyKey } from "@/domain/players/jerseyAvatar";
import { JERSEY_MIN_RATING } from "@/domain/players/jerseyCatalog";
import { COINS } from "@/domain/progression/coins";
import { bestTier } from "@/domain/progression/cosmeticTiers";
import type { ProfileStyle } from "@/domain/progression/cosmetics";
import { jerseyKit } from "@/domain/progression/jerseyKits";
import { emptyHooks, jerseyGroup, type JerseyGroup } from "@/domain/progression/lockerSlots";
import { jerseyNumber } from "@/domain/types";
import TileOverlay from "./TileOverlay";
import { surname } from "@/domain/players/names";

const GROUPS: { group: JerseyGroup; label: string; ratings: string }[] = [
  { group: "galaxy", label: "Galaxy", ratings: "99" },
  { group: "diamond", label: "Diamond", ratings: "95 to 98" },
  { group: "platinum", label: "Platinum", ratings: `${JERSEY_MIN_RATING} to 94` },
];

/**
 * The locker's Legends: every team and number a player wore in a season rated Platinum or better, in three groups.
 * Win a series with a player to earn his jerseys, then buy each one; a tile shows it at the best tier you own.
 */
export default function LegendShop({
  style,
  owned,
  coins,
  busy,
  earned,
  revealed,
  hintFor,
  tipFor,
  onReveal,
  onBuy,
  onWear,
}: {
  style: ProfileStyle;
  owned: string[];
  coins: number;
  busy: boolean;
  /** The players whose jerseys the GM has earned (won a series with). */
  earned: ReadonlySet<number>;
  /** The locked tile showing how to earn it. */
  revealed: string | null;
  /** How to earn a player's jerseys, from his achievement ("jersey:<player id>"). */
  hintFor: (key: string) => string | undefined;
  /** A tile's tooltip from his achievement: its name once earned, how to earn it before. */
  tipFor: (key: string, owned: boolean) => string;
  onReveal: (item: string) => void;
  onBuy: (item: string, patch: Partial<ProfileStyle>) => void;
  onWear: (patch: Partial<ProfileStyle>) => void;
}) {
  const [query, setQuery] = useState("");
  const worn = jerseyKey(style.avatar);
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? AVATAR_JERSEYS.filter(
          ({ player: p }) => p.name.toLowerCase().includes(q) || p.teams[0]?.toLowerCase().includes(q),
        )
      : AVATAR_JERSEYS;
    // Earned first within each group, then the rest.
    const sorted = [...list].sort((a, b) => Number(earned.has(b.player.id)) - Number(earned.has(a.player.id)));
    return GROUPS.map((g) => ({ ...g, jerseys: sorted.filter(({ key }) => jerseyGroup(key) === g.group) }));
  }, [query, earned]);

  return (
    <>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search players or teams"
        aria-label="Search players or teams"
        className="mt-3 w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-[16px] text-white placeholder:text-neutral-600 focus:border-brand-500 focus:outline-none"
      />
      <p className="mt-2 text-2xs text-neutral-600">
        Every team and number a player wore in a Platinum season or better, in his era&rsquo;s uniforms. Win a series
        with him to earn his jerseys.
      </p>
      <div className="mt-2 max-h-96 overflow-y-auto pr-1">
        {groups.map(({ group, label, ratings, jerseys }) =>
          jerseys.length === 0 ? null : (
            <section key={group} className="mb-3">
              <Eyebrow as="h3" size="xs" className="mb-1.5 text-neutral-400">
                {label}{" "}
                <span className="font-normal normal-case tracking-normal text-neutral-600">· rated {ratings} ·</span>{" "}
                <span className="font-coins">
                  <Icon name="toll" /> {COINS.JERSEY_COSTS[group].toLocaleString()}
                </span>
              </Eyebrow>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {jerseys.map(({ key, player: p }) => {
                  const isEarned = earned.has(p.id) || worn === key;
                  const item = `jersey:${key}`;
                  const purchased = owned.includes(item);
                  const have = isEarned && purchased;
                  const price = COINS.JERSEY_COSTS[group];
                  const canBuy = isEarned && !purchased && coins >= price;
                  const state = !isEarned ? "locked" : purchased ? "owned" : "earned";
                  const tier = bestTier("jersey", key, owned);
                  const kit = jerseyKit(key, tier ?? 1);
                  return (
                    <button
                      key={key}
                      title={
                        tipFor(`jersey:${p.id}`, have) ||
                        (have ? p.name : !isEarned ? `Win a series with ${p.name}` : `${price} coins to unlock`)
                      }
                      className={`relative flex flex-col items-center gap-1 rounded-xl border p-1.5 transition ${worn === key ? "border-brand-500 bg-brand-500/10" : "border-neutral-800 bg-neutral-900/60 hover:border-neutral-600"} ${state === "owned" ? "" : "[&>:not(.tile-lock)]:opacity-40"}`}
                      disabled={busy || (state === "earned" && !canBuy)}
                      onClick={() => {
                        const avatar = jerseyAvatarValue(p);
                        if (state === "locked") onReveal(item);
                        else if (have) onWear({ avatar, avatarTier: tier });
                        else if (canBuy) onBuy(item, { avatar, avatarTier: undefined });
                      }}
                    >
                      {kit && (
                        <JerseyArt
                          kit={kit}
                          number={String(jerseyNumber(p))}
                          disc
                          className="h-12 w-12"
                          label={`${p.name}, number ${jerseyNumber(p)}`}
                        />
                      )}
                      <span className="w-full truncate text-center text-3xs text-neutral-400">{surname(p.name)}</span>
                      <span className="-mt-1 w-full truncate text-center text-4xs text-neutral-600">{p.teams[0]}</span>
                      {state !== "owned" && (
                        <TileOverlay
                          state={state}
                          price={price}
                          affordable={canBuy}
                          hint={hintFor(`jersey:${p.id}`) ?? `Win a series with ${p.name}.`}
                          revealed={revealed === item}
                          small
                        />
                      )}
                    </button>
                  );
                })}
                {!query.trim() &&
                  Array.from({ length: emptyHooks("jersey", jerseys.length) }, (_, i) => (
                    <div key={`hook-${i}`} aria-hidden className="rounded-xl border border-dashed border-neutral-900" />
                  ))}
              </div>
            </section>
          ),
        )}
      </div>
    </>
  );
}
