"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon from "@/components/ui/Icon";

import Link from "next/link";
import { useEffect } from "react";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import { useAchievements } from "@/hooks/AchievementsContext";
import { ACHIEVEMENT_COUNT, type Reward } from "@/domain/progression/achievements";
import { RINGS } from "@/domain/progression/cosmetics";
import { COURTS } from "@/domain/progression/courtStyles";
import { BANNERS } from "@/domain/progression/bannerStyles";
import type { Player } from "@/domain/types";
import playersData from "@/content/players.json";
import { jerseyNumber } from "@/domain/types";
import { kitSeason } from "@/domain/players/jerseyEras";
import NameText from "@/components/ui/NameText";

const PLAYERS = new Map((playersData as Player[]).map((p) => [p.id, p]));

export function RewardPreview({ reward, size = 40 }: { reward: Reward; size?: number }) {
  if (reward.kind === "jersey") {
    const p = PLAYERS.get(reward.playerId);
    return p ? (
      <PlayerSilhouette
        teams={p.teams}
        season={kitSeason(p)}
        number={jerseyNumber(p)}
        name={p.name}
        className="h-10 w-10"
        disc
      />
    ) : null;
  }
  if (reward.kind === "ring") {
    return (
      <span
        className="inline-block rounded-full"
        style={{ width: size, height: size, background: RINGS[reward.id]?.css, padding: 4 }}
      >
        <span className="block h-full w-full rounded-full bg-neutral-900" />
      </span>
    );
  }
  if (reward.kind === "court") {
    const court = COURTS[reward.id]?.tiers[0];
    return (
      <span
        className="inline-block rounded-md border-2"
        style={{ width: size, height: size * 0.7, background: court?.key, borderColor: court?.apron.color }}
      />
    );
  }
  if (reward.kind === "header")
    return (
      <span
        className="inline-block rounded-md"
        style={{ width: size, height: size * 0.5, background: BANNERS[reward.id]?.css }}
      />
    );
  return <NameText text="Aa" color={reward.id} className="text-lg font-extrabold" />;
}

/** Toasts for newly unlocked achievements. Rendered once, inside AchievementsProvider (app/layout.tsx). */
export default function AchievementToasts() {
  const { toasts, summary, dismiss: onDismiss, dismissAll: onDismissAll } = useAchievements();
  // Auto-dismiss the first toast after 10s so they don't pile up forever.
  const firstToastId = toasts[0]?.id;
  useEffect(() => {
    if (!firstToastId) return;
    const t = setTimeout(() => onDismiss(firstToastId), 10000);
    return () => clearTimeout(t);
    // One timer per toast: onDismiss is a new function each render and mustn't restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstToastId]);

  if (!toasts.length && summary === null) return null;
  const shown = toasts.slice(0, 3);
  const more = toasts.length - shown.length;

  // No pointer-events-none wrapper — mobile Safari can't reliably re-enable
  // clicks on children. Instead we use a semi-transparent backdrop that itself
  // is the dismiss-all target: tap anywhere outside a toast to dismiss all.
  return (
    <div className="fixed inset-0 z-toast" onClick={onDismissAll} role="presentation">
      <div className="absolute inset-x-0 bottom-4 flex flex-col items-center gap-2 px-4">
        {summary !== null && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm animate-pop rounded-2xl border border-brand-500/50 bg-neutral-950/95 p-4 shadow-2xl backdrop-blur"
          >
            <Eyebrow size="sm" className="text-brand-400">
              Achievements are here
            </Eyebrow>
            <p className="mt-1 text-sm font-semibold text-white">
              Your past games already unlocked {summary} of {ACHIEVEMENT_COUNT}.
            </p>
            <div className="mt-3 flex items-center gap-3">
              <Link
                href="/profile#achievements"
                onClick={onDismissAll}
                className="font-button rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-bold text-black"
              >
                See them &amp; equip
              </Link>
              <button onClick={onDismissAll} className="text-xs font-semibold text-neutral-500">
                Later
              </button>
            </div>
          </div>
        )}
        {shown.map((a) => (
          <button
            key={a.id}
            onClick={(e) => {
              e.stopPropagation();
              onDismiss(a.id);
            }}
            className="flex w-full max-w-sm animate-pop items-center gap-3 rounded-2xl border border-brand-500/50 bg-neutral-950/95 p-4 shadow-2xl backdrop-blur transition active:scale-[0.98] hover:border-brand-500"
          >
            {a.reward ? (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden">
                <RewardPreview reward={a.reward} size={36} />
              </span>
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500/15 text-xl text-brand-400">
                <Icon name="trophy" />
              </span>
            )}
            <div className="min-w-0 flex-1 text-left">
              <Eyebrow size="sm" className="text-brand-400">
                Unlocked
              </Eyebrow>
              <p className="text-sm font-bold text-white">{a.name}</p>
            </div>
            <span className="shrink-0 text-xs text-neutral-500">✕</span>
          </button>
        ))}
        {(more > 0 || shown.length > 0) && (
          <button
            onClick={onDismissAll}
            className="rounded-full bg-neutral-800 px-5 py-2.5 text-sm font-semibold text-neutral-300 shadow-lg transition active:scale-95 hover:text-brand-400"
          >
            {more > 0 ? `Dismiss all (+${more} more)` : "Dismiss"}
          </button>
        )}
      </div>
    </div>
  );
}
