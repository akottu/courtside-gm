"use client";

import { pollWhileVisible, refreshOnReturn } from "./pollWhileVisible";
import { requireNoActiveGame } from "./activeGame";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MatchRow, SealedBid } from "@/domain/pvp/pvp";
import { isUuid } from "@/domain/ids";
import { supabase } from "@/data/supabase";

export type MatchActionBody =
  | {
      op: "create";
      /** Omit for a random pool sized for the mode. */
      category?: string | null;
      format?: "sealed" | "rounds" | "live";
      visibility?: "private" | "public";
      mode?: string;
      shotClock?: number;
      /** A direct challenge to this player. */
      inviteeId?: string;
    }
  | { op: "quick"; format?: "rounds" | "live"; mode?: string; shotClock?: number }
  | { op: "decline"; id: string }
  | { op: "hint"; id: string; hint: string }
  | { op: "timeout"; id: string }
  | { op: "list"; id: string; bids: { player_id: number; passed: boolean; amount: number }[] }
  | { op: "join"; id: string }
  | { op: "bid"; id: string; passed: boolean; amount?: number }
  | { op: "grab"; id: string; turn: number }
  | { op: "place"; id: string; slot: number }
  | { op: "steal"; id: string; take: boolean }
  | { op: "raise" | "drop"; id: string; price?: number }
  | { op: "forfeit"; id: string }
  | { op: "cancel"; id: string }
  | { op: "ready"; id: string }
  | { op: "recap"; id: string }
  | { op: "calloff"; id: string }
  | { op: "resign"; id: string }
  | { op: "leave"; id: string }
  | { op: "bot_check"; id: string }
  | { op: "nominate"; id: string; playerId: number; passed: boolean; amount?: number };

/** Sends a move to the server route, signed with the current session. */
/** Starting or joining a new match waits for an unfinished game against the CPU to be finished or resigned. */
const STARTS_A_MATCH: ReadonlySet<string> = new Set(["create", "quick", "join"]);
export const FINISH_FIRST = "Finish or resign your game against the CPU first.";

export async function matchAction(
  body: MatchActionBody,
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: "Accounts aren't set up on this site." };
  // A game against the CPU left unfinished comes first (the gate says so).
  if (STARTS_A_MATCH.has(body.op) && !requireNoActiveGame()) return { ok: false, error: FINISH_FIRST };
  const { getAccessToken } = await import("@/data/getAccessToken");
  const token = await getAccessToken();
  if (!token) return { ok: false, error: "Sign in to play head-to-head." };
  try {
    const res = await fetch("/api/match", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) return { ok: false, error: (json.error as string) || `Request failed (${res.status}).` };
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection." };
  }
}

const POLL_MS = 15_000;

/**
 * One match row, kept current: Supabase Realtime pushes a refresh the moment
 * the server writes a move, with a slow poll as a fallback. Also loads the
 * viewer's own bid for the turn in play (readable only by them).
 */
export function useMatch(id: string | null, userId: string | null) {
  const [match, setMatch] = useState<MatchRow | null>(null);
  const [myBid, setMyBid] = useState<{ passed: boolean; amount: number; list: SealedBid[] | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const settled = useRef(false);

  const refresh = useCallback(async () => {
    if (!supabase || !id || !userId) return;
    // A link that isn't a match id (cut short, mistyped) is simply not found.
    if (!isUuid(id)) {
      setLoading(false);
      setError("not_found");
      setMatch(null);
      return;
    }
    const res = await supabase.from("matches").select("*").eq("id", id).maybeSingle();
    const err = res.error;
    let data = res.data;
    // A private invite isn't readable until you're in it: look it up by id.
    if (!data && !err) {
      const peek = await supabase.rpc("peek_match", { p_id: id });
      data = ((peek.data as MatchRow[] | null) ?? [])[0] ?? null;
    }
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    setError(data ? null : "not_found");
    const row = (data as MatchRow | null) ?? null;
    settled.current = Boolean(row && !["waiting", "active"].includes(row.status));
    setMatch(row);
    if (row && row.status === "active") {
      const { data: bid } = await supabase
        .from("match_bids")
        .select("passed, amount, list")
        .eq("match_id", row.id)
        .eq("turn", row.turn)
        .eq("user_id", userId)
        .maybeSingle();
      setMyBid((bid as { passed: boolean; amount: number; list: SealedBid[] | null } | null) ?? null);
    } else setMyBid(null);
  }, [id, userId]);

  useEffect(() => {
    if (!supabase || !id || !userId) return;
    const client = supabase;
    void refresh();
    // Live updates bring each move; the timer fetches only while they're down (not yet
    // connected, or dropped), so a game never stalls. A finished game no longer changes.
    let live = false;
    let channel: ReturnType<typeof client.channel> | null = null;
    try {
      channel = client
        .channel(`match-${id}-${Date.now()}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "matches", filter: `id=eq.${id}` }, () => {
          void refresh();
        })
        .subscribe((status) => {
          live = status === "SUBSCRIBED";
        });
    } catch {
      // Realtime subscription failed: the timer below keeps the game moving.
    }
    const stopPolling = pollWhileVisible(() => {
      if (!live && !settled.current) void refresh();
    }, POLL_MS);
    return () => {
      stopPolling();
      if (channel) void client.removeChannel(channel);
    };
  }, [id, userId, refresh]);

  return { match, myBid, loading, error, refresh };
}

/** The viewer's open and recent matches, for the home page. */
/**
 * This player's head-to-head games, refreshed every 30s. `activeOnly` loads
 * just the games in progress (all the home page needs: each row carries the
 * whole draft, so the finished ones are most of the download).
 */
export function useMyMatches(userId: string | null, { activeOnly = false }: { activeOnly?: boolean } = {}) {
  const [matches, setMatches] = useState<MatchRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  // Finished games don't change: they're loaded once, and the 30s refresh fetches only the ones still going.
  const finished = useRef<MatchRow[] | null>(null);
  const wasGoing = useRef<Set<string>>(new Set());

  const refresh = useCallback(async () => {
    if (!supabase || !userId) return;
    const going = activeOnly ? ["active"] : ["waiting", "active"];
    const mine = () =>
      supabase!
        .from("matches")
        .select("*")
        .or(`host_id.eq.${userId},guest_id.eq.${userId}`)
        .order("last_move_at", { ascending: false })
        .limit(30);
    const { data, error } = await mine().in("status", going);
    if (error) {
      setFailed(true);
      return;
    }
    const live = (data ?? []) as MatchRow[];
    if (!activeOnly) {
      // The finished ones: on the first load, and again when one we had as going has finished since.
      const ended = Array.from(wasGoing.current).some((id) => !live.some((m) => m.id === id));
      if (finished.current === null || ended) {
        const done = await mine().in("status", ["done", "forfeit"]);
        if (done.error) {
          setFailed(true);
          return;
        }
        finished.current = (done.data ?? []) as MatchRow[];
      }
      wasGoing.current = new Set(live.map((m) => m.id));
    }
    setFailed(false);
    setMatches(
      [...live, ...(finished.current ?? [])]
        .sort((a, b) => (b.last_move_at ?? "").localeCompare(a.last_move_at ?? ""))
        .slice(0, 30),
    );
  }, [userId, activeOnly]);

  useEffect(() => {
    if (!userId) {
      setMatches(null);
      return;
    }
    void refresh();
    return refreshOnReturn(() => void refresh());
  }, [userId, refresh]);

  return { matches, failed, refresh };
}

/**
 * Mystery: what this player's hints revealed about the player up for bid on
 * the current turn (readable only by them). Reloads when the match moves.
 */
export function useMatchHints(id: string | null, userId: string | null, turn: number | null, version: number | null) {
  const [hints, setHints] = useState<{ revealed: Record<string, unknown>; spent: number }>({ revealed: {}, spent: 0 });
  const load = useCallback(async () => {
    if (!supabase || !id || !userId || turn === null) return;
    const { data } = await supabase
      .from("match_hints")
      .select("revealed, spent")
      .eq("match_id", id)
      .eq("user_id", userId)
      .eq("turn", turn)
      .maybeSingle();
    setHints({ revealed: (data?.revealed as Record<string, unknown>) ?? {}, spent: (data?.spent as number) ?? 0 });
  }, [id, userId, turn]);
  useEffect(() => {
    void load();
  }, [load, version]);
  return { ...hints, reload: load };
}
