"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Avatar from "@/components/Avatar";
import PlayerSilhouette from "@/components/PlayerSilhouette";
import {
  ACHIEVEMENT_COUNT,
  achievementById,
  evaluateAchievements,
  unlockedRewards,
  type AchievementEvent,
  type AchievementInfo,
  type Reward,
} from "./achievements";
import { useAuth } from "./AuthContext";
import { buildStyle, nameStyle, NAME_COLORS, parseStyle, RINGS, type ProfileStyle } from "./cosmetics";
import { fetchUserGames } from "./gameRecords";
import { jerseyAvatarValue } from "./jerseyAvatar";
import { supabase } from "./supabase";
import type { Player } from "./types";
import playersData from "@/data/players.json";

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
  const { data: mem } = await supabase.from("group_members").select("match_id, place").eq("user_id", uid).not("place", "is", null);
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
      events.push({ kind: "group", at: gm.last_move_at as string, id: gm.id as string, size: seats.length, place, seed: seeds.indexOf(seat) + 1 });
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
        const fresh = ids.filter((id) => !seen!.has(id)).map((id) => achievementById.get(id)!).filter(Boolean);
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
    [style, setAvatar]
  );

  const rewards = useMemo(() => unlockedRewards(unlocked ?? new Set<string>()), [unlocked]);

  return (
    <Ctx.Provider value={{ unlocked, rewards, style, equip, refresh: () => void refresh() }}>
      {children}
      <Toasts
        toasts={toasts}
        summary={summary}
        style={style}
        onEquip={equip}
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
export function equipPatch(reward: Reward): Partial<ProfileStyle> {
  if (reward.kind === "jersey") return { avatar: jerseyAvatarValue(PLAYERS.get(reward.playerId)!) };
  if (reward.kind === "color") return { color: reward.id };
  return { ring: reward.id };
}

export function rewardLabel(reward: Reward): string {
  if (reward.kind === "jersey") {
    const p = PLAYERS.get(reward.playerId);
    return p ? `${p.name}'s ${p.teams[0]} #${p.number} jersey` : "A jersey";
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
      <span className="inline-block rounded-full" style={{ width: size, height: size, background: RINGS[reward.id]?.css, padding: 4 }}>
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
  style,
  onEquip,
  onDismiss,
  onDismissAll,
}: {
  toasts: AchievementInfo[];
  summary: number | null;
  style: ProfileStyle;
  onEquip: (patch: Partial<ProfileStyle>) => Promise<string | null>;
  onDismiss: (id: string) => void;
  onDismissAll: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());

  // Auto-dismiss the first toast after 10s so they don't pile up forever.
  // Use the toast ID as the key so the timer doesn't restart on unrelated re-renders.
  const firstToastId = toasts[0]?.id;
  useEffect(() => {
    if (!firstToastId) return;
    const t = setTimeout(() => onDismiss(firstToastId), 10000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstToastId]);

  if (!toasts.length && summary === null) return null;
  // Show only 1 toast at a time to avoid covering the whole screen.
  const shown = toasts.slice(0, 1);
  const more = toasts.length - shown.length;

  async function wear(id: string, patch: Partial<ProfileStyle>) {
    setBusy(id);
    const err = await onEquip(patch);
    setBusy(null);
    if (!err) setDone((d) => new Set(d).add(id));
  }

  return (
    <div className="fixed inset-x-0 bottom-4 z-[9999] flex flex-col items-center gap-2 px-4" style={{ pointerEvents: "none" }}>
      {summary !== null && (
        <div className="pointer-events-auto w-full max-w-sm animate-pop rounded-2xl border border-amber-500/50 bg-neutral-950/95 p-4 shadow-2xl backdrop-blur">
          <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">Achievements are here</p>
          <p className="mt-1 text-sm font-semibold text-white">
            Your past games already unlocked {summary} of {ACHIEVEMENT_COUNT}.
          </p>
          <div className="mt-3 flex items-center gap-3">
            <Link href="/profile#achievements" onClick={onDismissAll} className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-black">
              See them &amp; equip
            </Link>
            <button onClick={onDismissAll} className="text-xs font-semibold text-neutral-500">
              Later
            </button>
          </div>
        </div>
      )}
      {shown.map((a) => {
        const worn = done.has(a.id);
        const titleWorn = style.title === a.id || done.has(`${a.id}:title`);
        return (
          <div
            key={a.id}
            className="pointer-events-auto flex w-full max-w-sm animate-pop items-start gap-3 rounded-2xl border border-amber-500/50 bg-neutral-950/95 p-4 shadow-2xl backdrop-blur"
          >
            {a.reward ? (
              <span className="pointer-events-none flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden">
                <RewardPreview reward={a.reward} size={44} />
              </span>
            ) : (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-2xl">🏆</span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">Unlocked</p>
              <p className="text-sm font-bold text-white">{a.name}</p>
              <p className="text-xs text-neutral-400">{a.description}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {a.reward && (
                  <button
                    disabled={busy !== null || worn}
                    onClick={() => void wear(a.id, equipPatch(a.reward!))}
                    className="relative z-10 cursor-pointer rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-black disabled:opacity-60"
                  >
                    {worn ? "Equipped ✓" : `Equip ${a.reward.kind === "jersey" ? "jersey" : a.reward.kind === "color" ? "color" : "ring"}`}
                  </button>
                )}
                <button
                  disabled={busy !== null || titleWorn}
                  onClick={() => void wear(`${a.id}:title`, { title: a.id })}
                  className="relative z-10 cursor-pointer rounded-lg border border-neutral-700 px-3 py-1.5 text-xs font-semibold text-neutral-200 disabled:opacity-60"
                >
                  {titleWorn ? "Title on ✓" : "Wear as title"}
                </button>
                <button onClick={() => onDismiss(a.id)} className="relative z-10 ml-auto cursor-pointer text-xs font-semibold text-neutral-500">
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })}
      {more > 0 && (
        <Link
          href="/profile#achievements"
          onClick={onDismissAll}
          className="pointer-events-auto rounded-full bg-neutral-900 px-4 py-1.5 text-xs font-semibold text-amber-400"
        >
          +{more} more unlocked &rarr; see all
        </Link>
      )}
    </div>
  );
}

/** A GM's picture as it'd look with a patch applied (for previews). */
export function StylePreview({ name, style, size = 40 }: { name: string | null; style: ProfileStyle; size?: number }) {
  return <Avatar name={name} url={buildStyle(style)} size={size} />;
}
