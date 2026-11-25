"use client";

import { PoolLabel } from "@/components/TeamBadge";
import { IconText } from "@/components/Icon";
import { gameMode } from "@/lib/modes";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { groupAction } from "@/lib/groupClient";
import { matchAction } from "@/lib/matchClient";
import { ASYNC_LOBBY_MS, LIVE_LOBBY_MS, shotClockOf } from "@/lib/pvp";
import { categoryName } from "@/lib/stats";
import { supabase } from "@/lib/supabase";

interface OpenGame {
  kind: "duel" | "group";
  id: string;
  host: string;
  category: string;
  live: boolean;
  label: string;
  seats: string | null;
  created: string;
}

function ago(iso: string): string {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
}

/** Public games waiting for players. Live ones only while they're fresh. */
export default function OpenGames() {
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
        // "*" rather than a column list: works before and after the modes migration.
        .select("*")
        .eq("status", "waiting")
        .eq("visibility", "public")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(40),
      supabase
        .from("group_matches")
        .select("*")
        .eq("status", "waiting")
        .eq("visibility", "public")
        .order("created_at", { ascending: false })
        .limit(40),
    ]);
    const groupIds = (groups.data ?? []).map((g) => g.id as string);
    const counts = new Map<string, number>();
    const myGroupIds = new Set<string>();
    if (groupIds.length) {
      const { data: members } = await supabase.from("group_members").select("match_id, user_id").in("match_id", groupIds);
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
          seats: null,
          created: d.created_at as string,
        })),
      ...(groups.data ?? [])
        .filter((g) => g.host_id !== user.id && !myGroupIds.has(g.id as string) && fresh(g.created_at as string, g.pace === "live"))
        .map((g) => ({
          kind: "group" as const,
          id: g.id as string,
          host: g.host_name as string,
          category: g.mode === "gauntlet" ? "" : (g.category as string),
          live: g.pace === "live",
          label:
            g.mode === "gauntlet"
              ? `✂️ The Cut · group of ${g.size}`
              : `🏆 Playoff Run · group of ${g.size} · ${g.format === "live" ? "Live" : g.format === "rounds" ? "Round by round" : g.pace === "live" ? "Live sealed" : "Sealed list"}`,
          seats: `${counts.get(g.id as string) ?? 1}/${g.size}`,
          created: g.created_at as string,
        })),
    ].sort((a, b) => Number(b.live) - Number(a.live) || b.created.localeCompare(a.created));
    setGames(list);
  }, [user]);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 15_000);
    return () => clearInterval(t);
  }, [load]);

  if (!user) return null;

  async function join(g: OpenGame) {
    setBusy(g.id);
    setError(null);
    const result = g.kind === "group" ? await groupAction({ op: "join", id: g.id }) : await matchAction({ op: "join", id: g.id });
    setBusy(null);
    if (!result.ok) {
      setError(result.error);
      void load();
      return;
    }
    router.push(`/${g.kind === "group" ? "group" : "match"}/${g.id}`);
  }

  return (
    <section className="w-full text-left">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-widest text-amber-400">Open games</h2>
      {games === null ? (
        <div className="h-11 animate-pulse rounded-xl bg-neutral-900/70" />
      ) : games.length === 0 ? (
        <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-4 text-center text-xs text-neutral-500">
          No open games right now. Use Quick match to open one; it shows up here for others.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {games.map((g) => (
            <li key={g.id} className="flex items-center gap-3 rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-white">
                  {g.live && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-red-500 align-middle" />}
                  {g.host}
                  <IconText className="ml-2 text-xs font-normal text-neutral-500" text={g.label} />
                </span>
                <span className="flex min-w-0 items-center text-[11px] text-neutral-500">
                  <PoolLabel id={g.category ?? "random"} name={g.category ? categoryName(g.category) : "Random pools"} />
                  <span className="shrink-0 whitespace-pre">{g.seats ? ` · ${g.seats} seats` : ""} · {ago(g.created)}</span>
                </span>
              </span>
              <button
                onClick={() => void join(g)}
                disabled={busy !== null}
                className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-black transition hover:bg-amber-400 disabled:opacity-50"
              >
                {busy === g.id ? "Joining…" : "Join"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </section>
  );
}
