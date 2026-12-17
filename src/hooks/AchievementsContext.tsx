"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  achievementById,
  achievementsToShow,
  evaluateAchievements,
  unlockedRewards,
  type AchievementEvent,
  type AchievementInfo,
  type Reward,
} from "@/domain/progression/achievements";
import { useAuth } from "./AuthContext";
import { buildStyle, NAME_COLORS, parseStyle, RINGS, type ProfileStyle } from "@/domain/progression/cosmetics";
import { kitForId } from "@/domain/progression/practiceKits";
import { COURTS, HEADERS } from "@/domain/progression/premiumCosmetics";
import { loadUserGames } from "@/data/gameHistory";
import type { GameRecord } from "@/domain/gameRecord";
import { jerseyAvatarValue } from "@/domain/players/jerseyAvatar";
import { supabase } from "@/data/supabase";
import type { Player } from "@/domain/types";
import playersData from "@/content/players.json";
import { jerseyNumber } from "@/domain/types";

/** Fire after a series or group draft finishes, so new unlocks show right away. */
export const PLAYED_EVENT = "courtside:played";
export function announcePlayed() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PLAYED_EVENT));
}

interface AchievementsValue {
  /** Achievement id -> when it unlocked. Null until loaded. */
  unlocked: Map<string, string> | null;
  rewards: ReturnType<typeof unlockedRewards>;
  /** What the GM is wearing now. */
  style: ProfileStyle;
  equip: (patch: Partial<ProfileStyle>) => Promise<string | null>;
  refresh: () => void;
  /** Newly unlocked achievements waiting to be shown (components/progression/AchievementToasts). */
  toasts: AchievementInfo[];
  /** On first load: how many achievements past games already unlocked, or null. */
  summary: number | null;
  dismiss: (id: string) => void;
  dismissAll: () => void;
}

const Ctx = createContext<AchievementsValue | null>(null);
const PLAYERS = new Map((playersData as Player[]).map((p) => [p.id, p]));
const seenKey = (uid: string) => `cgm-achievements-seen:${uid}`;

/**
 * Every achievement event: the games (from this browser's copy plus any played
 * since, src/data/gameHistory, so a page load or a game just finished costs a
 * few rows, not the whole history again) and finishes in group games.
 */
async function loadEvents(uid: string): Promise<{ events: AchievementEvent[]; games: GameRecord[] } | null> {
  if (!supabase) return null;
  const fetched = await loadUserGames(supabase, uid);
  if (!fetched.ok) return null;
  const allGames = fetched.games;
  const events: AchievementEvent[] = allGames.map((game) => ({ kind: "game", at: game.played_at, game }));
  const { data: mem } = await supabase
    .from("group_members")
    .select("match_id, place")
    .eq("user_id", uid)
    .not("place", "is", null);
  const ids = (mem ?? []).map((m) => m.match_id as string);
  if (ids.length) {
    const { data: groups } = await supabase
      .from("group_matches")
      .select("id, results, last_move_at, seats:state->seats")
      .in("id", ids)
      .eq("status", "done");
    for (const gm of groups ?? []) {
      const seats = (gm.seats ?? []) as { userId: string }[];
      const seat = seats.findIndex((s) => s.userId === uid);
      const seeds = ((gm.results as { seeds?: number[] } | null)?.seeds ?? []) as number[];
      const place = (mem ?? []).find((m) => m.match_id === gm.id)?.place as number;
      if (seat < 0 || !place) continue;
      events.push({
        kind: "group",
        at: gm.last_move_at as string,
        id: gm.id as string,
        size: seats.length,
        place,
        seed: seeds.indexOf(seat) + 1,
      });
    }
  }
  // Franchise months in which the team reached 100 power (Triple Digits). None before its schema change.
  const { data: centuries } = await supabase
    .from("franchise_teams")
    .select("month, century_at")
    .eq("user_id", uid)
    .not("century_at", "is", null);
  for (const c of centuries ?? [])
    events.push({ kind: "century", at: c.century_at as string, month: c.month as string });
  return { events, games: allGames };
}

export function AchievementsProvider({ children }: { children: ReactNode }) {
  const { user, avatarUrl, setAvatar } = useAuth();
  const [unlocked, setUnlocked] = useState<Map<string, string> | null>(null);
  const [toasts, setToasts] = useState<AchievementInfo[]>([]);
  const [summary, setSummary] = useState<number | null>(null);
  const uid = user?.id ?? null;
  const loading = useRef(false);

  const refresh = useCallback(async () => {
    if (!uid || loading.current) return;
    loading.current = true;
    try {
      const loaded = await loadEvents(uid);
      if (!loaded) return;
      const next = evaluateAchievements(loaded.events);
      setUnlocked(next);
      // Toast only what this device hasn't shown yet. The very first time,
      // everything already earned is summed up in one toast instead.
      let seen: string[] | null = null;
      try {
        const raw = localStorage.getItem(seenKey(uid));
        const parsed: unknown = raw ? JSON.parse(raw) : null;
        seen = Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : null;
      } catch {
        seen = null;
      }
      const { fresh, summary: earned, shown } = achievementsToShow(seen, Array.from(next.keys()));
      if (earned !== null) setSummary(earned);
      const newlyUnlocked = fresh.map((id) => achievementById.get(id)).filter((a): a is AchievementInfo => !!a);
      if (newlyUnlocked.length) setToasts((t) => [...t, ...newlyUnlocked]);
      try {
        localStorage.setItem(seenKey(uid), JSON.stringify(shown));
      } catch {
        // Private mode: toasts may repeat on this device; harmless.
      }
    } finally {
      loading.current = false;
    }
  }, [uid]);

  useEffect(() => {
    setUnlocked(null);
    setToasts([]);
    setSummary(null);
    void refresh();
  }, [refresh]);

  useEffect(() => {
    // A save can land a moment after the results screen appears.
    const onPlayed = () => setTimeout(() => void refresh(), 1500);
    window.addEventListener(PLAYED_EVENT, onPlayed);
    return () => window.removeEventListener(PLAYED_EVENT, onPlayed);
  }, [refresh]);

  const style = useMemo(() => parseStyle(avatarUrl), [avatarUrl]);

  const equip = useCallback(
    async (patch: Partial<ProfileStyle>) => {
      // Every account wears a kit; one from before the kits gets its own the first time it changes its look.
      const kit = style.kit ?? (user ? kitForId(user.id) : undefined);
      return setAvatar(buildStyle({ ...style, kit, ...patch }) ?? "none");
    },
    [style, setAvatar, user],
  );

  const rewards = useMemo(() => unlockedRewards(unlocked ?? new Set<string>()), [unlocked]);

  return (
    <Ctx.Provider
      value={{
        unlocked,
        rewards,
        style,
        equip,
        refresh: () => void refresh(),
        toasts,
        summary,
        dismiss: (id) => setToasts((t) => t.filter((a) => a.id !== id)),
        dismissAll: () => {
          setToasts([]);
          setSummary(null);
        },
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAchievements(): AchievementsValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAchievements must be used within AchievementsProvider");
  return v;
}

/** The signed-in GM's look, or null outside the provider (pages that don't have one) or before sign-in. */
export function useMyStyle(): ProfileStyle | null {
  const v = useContext(Ctx);
  return v ? v.style : null;
}

/** What equipping a reward changes on the GM's style. */
export function equipPatch(reward: Reward, team?: string): Partial<ProfileStyle> {
  if (reward.kind === "jersey") {
    const p = PLAYERS.get(reward.playerId);
    return { avatar: p ? jerseyAvatarValue(p, team ?? reward.team) : "none" };
  }
  if (reward.kind === "color") return { color: reward.id, colorTier: undefined };
  if (reward.kind === "court") return { court: reward.id, courtTier: undefined };
  if (reward.kind === "header") return { header: reward.id, headerTier: undefined };
  return { ring: reward.id, ringTier: undefined };
}

export function rewardLabel(reward: Reward): string {
  if (reward.kind === "jersey") {
    const p = PLAYERS.get(reward.playerId);
    const team = reward.team ?? p?.teams[0];
    return p ? `${p.name}'s ${team} #${jerseyNumber(p)} jersey` : "A jersey";
  }
  if (reward.kind === "color") return `${NAME_COLORS[reward.id]?.label ?? reward.id} name color`;
  if (reward.kind === "court") return `${COURTS[reward.id]?.label ?? reward.id} court`;
  if (reward.kind === "header") return `${HEADERS[reward.id]?.label ?? reward.id} banner`;
  return `${RINGS[reward.id]?.label ?? reward.id} ring`;
}
