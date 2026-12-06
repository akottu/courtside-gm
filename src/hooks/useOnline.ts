"use client";

import type { GroupLobbyMode } from "@/domain/modes/modes";

import { pollWhileVisible } from "./pollWhileVisible";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthContext";
import { groupAction } from "./groupClient";
import { ONLINE_GROUP_SIZE } from "@/domain/pvp/groupDraft";
import { matchAction } from "./matchClient";
import { gameMode } from "@/domain/modes/modes";
import { MODE_CATALOG } from "@/domain/modes/catalog";

/** An Online group game's label: its mode's emoji and name (The Cut is "gauntlet" on the row), and its size. */
function groupLobbyLabel(mode: string | null, size: number): string {
  const m = MODE_CATALOG.find((x) => x.id === (mode === "gauntlet" ? "group-gauntlet" : (mode ?? "playoff-run")));
  return `${m?.emoji ?? "🏆"} ${m?.name ?? "Group game"} · group of ${size}`;
}
import { ASYNC_LOBBY_MS, LIVE_LOBBY_MS, shotClockOf } from "@/domain/pvp/pvp";
import { supabase } from "@/data/supabase";

/** A public game waiting for players. */
export interface OpenGame {
  kind: "duel" | "group";
  id: string;
  host: string;
  category: string;
  live: boolean;
  /** "✂️ The Cut · group of 8", "🏀 Blacktop · Live · 24s"… */
  label: string;
  /** The mode id ("blacktop", "gauntlet"…). */
  mode: string;
  seats: string | null;
  created: string;
}

export function ago(iso: string): string {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
}

/** Public games waiting for players (live ones only while fresh), refreshed every 15s, and a way to join one. */
export function useOpenGames() {
  const router = useRouter();
  const { user } = useAuth();
  const [games, setGames] = useState<OpenGame[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!supabase || !user) return;
    const since = new Date(Date.now() - ASYNC_LOBBY_MS).toISOString();
    const fresh = (iso: string, live: boolean) => !live || Date.now() - new Date(iso).getTime() < LIVE_LOBBY_MS;
    const [duels, groups] = await Promise.all([
      supabase
        .from("matches")
        // Only what the list shows: each row's draft state is most of its size.
        .select("id, host_id, host_name, category, format, mode, shot_clock, created_at")
        .eq("status", "waiting")
        .eq("visibility", "public")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(40),
      supabase
        .from("group_matches")
        .select("id, host_id, host_name, category, mode, size, format, pace, created_at")
        .eq("status", "waiting")
        .eq("visibility", "public")
        .order("created_at", { ascending: false })
        .limit(40),
    ]);
    const groupIds = (groups.data ?? []).map((g) => g.id as string);
    const counts = new Map<string, number>();
    const myGroupIds = new Set<string>();
    if (groupIds.length) {
      const { data: members } = await supabase
        .from("group_members")
        .select("match_id, user_id")
        .in("match_id", groupIds);
      for (const m of members ?? []) {
        counts.set(m.match_id as string, (counts.get(m.match_id as string) ?? 0) + 1);
        if ((m.user_id as string) === user.id) myGroupIds.add(m.match_id as string);
      }
    }
    const list: OpenGame[] = [
      ...(duels.data ?? [])
        .filter((d) => d.host_id !== user.id && fresh(d.created_at as string, d.format === "live"))
        .map((d) => ({
          kind: "duel" as const,
          id: d.id as string,
          host: d.host_name as string,
          category: d.category as string,
          live: d.format === "live",
          label: `${gameMode(d.mode as string | null).emoji} ${gameMode(d.mode as string | null).name} · ${d.format === "live" ? `Live · ${shotClockOf(d)}s` : d.format === "sealed" ? "Sealed list" : "Async"}`,
          mode: (d.mode as string | null) ?? "standard",
          seats: null,
          created: d.created_at as string,
        })),
      ...(groups.data ?? [])
        .filter(
          (g) =>
            g.host_id !== user.id &&
            !myGroupIds.has(g.id as string) &&
            fresh(g.created_at as string, g.pace === "live"),
        )
        .map((g) => ({
          kind: "group" as const,
          id: g.id as string,
          host: g.host_name as string,
          category: g.mode === "gauntlet" ? "" : (g.category as string),
          live: g.pace === "live",
          label: groupLobbyLabel(g.mode as string | null, g.size as number),
          mode: (g.mode as string | null) ?? "playoff-run",
          seats: `${counts.get(g.id as string) ?? 1}/${g.size}`,
          created: g.created_at as string,
        })),
    ].sort((a, b) => Number(b.live) - Number(a.live) || b.created.localeCompare(a.created));
    setGames(list);
  }, [user]);

  useEffect(() => {
    void load();
    return pollWhileVisible(() => void load(), 15_000);
  }, [load]);

  async function join(g: OpenGame) {
    setBusy(g.id);
    setError(null);
    const result =
      g.kind === "group" ? await groupAction({ op: "join", id: g.id }) : await matchAction({ op: "join", id: g.id });
    setBusy(null);
    if (!result.ok) {
      setError(result.error);
      void load();
      return;
    }
    router.push(`/${g.kind === "group" ? "group" : "match"}/${g.id}`);
  }

  return { games, join, busy, error, signedIn: Boolean(user) };
}

/** One group mode's open Online lobby. */
export interface Lobby {
  id: string | null;
  joined: number;
  size: number;
  member: boolean;
  started: boolean;
}

/** The open Online lobby for a group mode, refreshed every 15s, and a way to take a seat. */
export function useOnlineLobby(mode: GroupLobbyMode) {
  const router = useRouter();
  const { user } = useAuth();
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    const res = await groupAction({ op: "online_lobby", mode });
    if (res.ok) setLobby(res.data as unknown as Lobby);
  }, [mode, user]);

  useEffect(() => {
    setLobby(null);
    void load();
    return pollWhileVisible(() => void load(), 15_000);
  }, [load]);

  async function join() {
    if (lobby?.member && lobby.id) {
      router.push(`/group/${lobby.id}`);
      return;
    }
    setBusy(true);
    setError(null);
    const res = await groupAction({ op: "online_lobby", mode, join: true });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.push(`/group/${(res.data as unknown as Lobby).id}`);
  }

  return { lobby, size: lobby?.size ?? ONLINE_GROUP_SIZE, joined: lobby?.joined ?? 0, join, busy, error };
}
