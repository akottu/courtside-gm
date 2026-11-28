"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Avatar from "@/components/ui/Avatar";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import {
  ACHIEVEMENT_COUNT,
  achievementById,
  evaluateAchievements,
  unlockedRewards,
  type AchievementEvent,
  type AchievementInfo,
  type Reward,
} from "@/domain/progression/achievements";
import { useAuth } from "./AuthContext";
import {
  buildStyle,
  nameStyle,
  NAME_COLORS,
  parseStyle,
  RINGS,
  type ProfileStyle,
} from "@/domain/progression/cosmetics";
import { fetchUserGames } from "@/data/gameRecords";
import { jerseyAvatarValue } from "@/domain/players/jerseyAvatar";
import { supabase } from "@/data/supabase";
import type { Player } from "@/domain/types";
import playersData from "@/content/players.json";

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
}

const Ctx = createContext<AchievementsValue | null>(null);
const PLAYERS = new Map((playersData as Player[]).map((p) => [p.id, p]));
const seenKey = (uid: string) => `cgm-achievements-seen:${uid}`;

async function loadEvents(uid: string): Promise<AchievementEvent[] | null> {
  if (!supabase) return null;
  const games = await fetchUserGames(supabase, uid);
  if (!games.ok) return null;
  const events: AchievementEvent[] = games.games.map((game) => ({ kind: "game", at: game.played_at, game }));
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
  return events;
}

export function AchievementsProvider({ children }: { children: ReactNode }) {
  const { user, avatarUrl, providerAvatarUrl, setAvatar } = useAuth();
  const [unlocked, setUnlocked] = useState<Map<string, string> | null>(null);
  const [toasts, setToasts] = useState<AchievementInfo[]>([]);
  const [summary, setSummary] = useState<number | null>(null);
  const uid = user?.id ?? null;
  const loading = useRef(false);

  const refresh = useCallback(async () => {
    if (!uid || loading.current) return;
    loading.current = true;
    try {
      const events = await loadEvents(uid);
      if (!events) return;
      const next = evaluateAchievements(events);
      setUnlocked(next);
      // Toast only what this device hasn't shown yet. The very first time,
      // everything already earned is summed up in one toast instead.
      let seen: Set<string> | null = null;
      try {
        const raw = localStorage.getItem(seenKey(uid));
        seen = raw ? new Set(JSON.parse(raw) as string[]) : null;
      } catch {
        seen = null;
      }
      const ids = Array.from(next.keys());
      if (seen === null) {
        if (ids.length > 0) setSummary(ids.length);
      } else {
        const fresh = ids
          .filter((id) => !seen!.has(id))
          .map((id) => achievementById.get(id)!)
          .filter(Boolean);
        if (fresh.length) setToasts((t) => [...t, ...fresh]);
      }
      try {
        localStorage.setItem(seenKey(uid), JSON.stringify(ids));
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

  const style = useMemo(() => {
    const s = parseStyle(avatarUrl);
    return { ...s, avatar: s.avatar ?? providerAvatarUrl };
  }, [avatarUrl, providerAvatarUrl]);

  const equip = useCallback(
    async (patch: Partial<ProfileStyle>) => {
      const next = { ...style, ...patch };
      return setAvatar(buildStyle(next) ?? "none");
    },
    [style, setAvatar],
  );

  const rewards = useMemo(() => unlockedRewards(unlocked ?? new Set<string>()), [unlocked]);

  return (
    <Ctx.Provider value={{ unlocked, rewards, style, equip, refresh: () => void refresh() }}>
      {children}
      <Toasts
        toasts={toasts}
        summary={summary}
        onDismiss={(id) => setToasts((t) => t.filter((a) => a.id !== id))}
        onDismissAll={() => {
          setToasts([]);
          setSummary(null);
        }}
      />
    </Ctx.Provider>
  );
}

export function useAchievements(): AchievementsValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAchievements must be used within AchievementsProvider");
  return v;
}

/** What equipping a reward changes on the GM's style. */
export function equipPatch(reward: Reward, team?: string): Partial<ProfileStyle> {
  if (reward.kind === "jersey") {
    const p = PLAYERS.get(reward.playerId);
    return { avatar: p ? jerseyAvatarValue(p, team ?? reward.team) : "none" };
  }
  if (reward.kind === "color") return { color: reward.id };
  return { ring: reward.id };
}

export function rewardLabel(reward: Reward): string {
  if (reward.kind === "jersey") {
    const p = PLAYERS.get(reward.playerId);
    const team = reward.team ?? p?.teams[0];
    return p ? `${p.name}'s ${team} #${p.number} jersey` : "A jersey";
  }
  if (reward.kind === "color") return `${NAME_COLORS[reward.id]?.label ?? reward.id} name color`;
  return `${RINGS[reward.id]?.label ?? reward.id} ring`;
}

export function RewardPreview({ reward, size = 40 }: { reward: Reward; size?: number }) {
  if (reward.kind === "jersey") {
    const p = PLAYERS.get(reward.playerId);
    return p ? <PlayerSilhouette teams={p.teams} number={p.number} name={p.name} className="h-10 w-10" /> : null;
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
  return (
    <span className="text-lg font-extrabold" style={nameStyle(reward.id)}>
      Aa
    </span>
  );
}

function Toasts({
  toasts,
  summary,
  onDismiss,
  onDismissAll,
}: {
  toasts: AchievementInfo[];
  summary: number | null;
  onDismiss: (id: string) => void;
  onDismissAll: () => void;
}) {
  // Auto-dismiss the first toast after 10s so they don't pile up forever.
  const firstToastId = toasts[0]?.id;
  useEffect(() => {
    if (!firstToastId) return;
    const t = setTimeout(() => onDismiss(firstToastId), 10000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstToastId]);

  if (!toasts.length && summary === null) return null;
  const shown = toasts.slice(0, 3);
  const more = toasts.length - shown.length;

  // No pointer-events-none wrapper — mobile Safari can't reliably re-enable
  // clicks on children. Instead we use a semi-transparent backdrop that itself
  // is the dismiss-all target: tap anywhere outside a toast to dismiss all.
  return (
    <div className="fixed inset-0 z-[9999]" onClick={onDismissAll} role="presentation">
      <div className="absolute inset-x-0 bottom-4 flex flex-col items-center gap-2 px-4">
        {summary !== null && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm animate-pop rounded-2xl border border-amber-500/50 bg-neutral-950/95 p-4 shadow-2xl backdrop-blur"
          >
            <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">Achievements are here</p>
            <p className="mt-1 text-sm font-semibold text-white">
              Your past games already unlocked {summary} of {ACHIEVEMENT_COUNT}.
            </p>
            <div className="mt-3 flex items-center gap-3">
              <Link
                href="/profile#achievements"
                onClick={onDismissAll}
                className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-black"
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
            className="flex w-full max-w-sm animate-pop items-center gap-3 rounded-2xl border border-amber-500/50 bg-neutral-950/95 p-4 shadow-2xl backdrop-blur transition active:scale-[0.98] hover:border-amber-500"
          >
            {a.reward ? (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden">
                <RewardPreview reward={a.reward} size={36} />
              </span>
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-xl">
                🏆
              </span>
            )}
            <div className="min-w-0 flex-1 text-left">
              <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">Unlocked</p>
              <p className="text-sm font-bold text-white">{a.name}</p>
            </div>
            <span className="shrink-0 text-xs text-neutral-500">✕</span>
          </button>
        ))}
        {(more > 0 || shown.length > 0) && (
          <button
            onClick={onDismissAll}
            className="rounded-full bg-neutral-800 px-5 py-2.5 text-sm font-semibold text-neutral-300 shadow-lg transition active:scale-95 hover:text-amber-400"
          >
            {more > 0 ? `Dismiss all (+${more} more)` : "Dismiss"}
          </button>
        )}
      </div>
    </div>
  );
}

/** A GM's picture as it'd look with a patch applied (for previews). */
export function StylePreview({ name, style, size = 40 }: { name: string | null; style: ProfileStyle; size?: number }) {
  return <Avatar name={name} url={buildStyle(style)} size={size} />;
}
