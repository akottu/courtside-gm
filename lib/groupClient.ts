"use client";

import { useCallback, useEffect, useState } from "react";
import { groupOwing, type GroupLine, type GroupResults, type GroupState } from "./groupDraft";
import type { MatchFormat } from "./pvp";
import { supabase } from "./supabase";
import type { CategoryId } from "./types";

export interface GroupMatchRow {
  id: string;
  code: string;
  category: CategoryId;
  size: number;
  host_id: string;
  host_name: string;
  /** False when the host runs the draft without a seat. Missing before the host-only migration. */
  host_plays?: boolean;
  status: "waiting" | "active" | "done" | "cancelled";
  visibility: "private" | "public";
  pace: "async" | "live";
  /** Rows from before group formats read as sealed (the column default). */
  format: MatchFormat;
  list_deadline: string | null;
  /** Round by round: when bidding on the current player closes. */
  round_deadline: string | null;
  state: GroupState | null;
  results: GroupResults | null;
  version: number;
  last_move_at: string;
  created_at: string;
}

export interface GroupMemberRow {
  user_id: string;
  name: string;
  submitted: boolean;
  /** Round by round: the round this member last bid in. */
  bid_turn: number | null;
  /** Missed bid clocks in a row, and whether the CPU is bidding for them now. */
  misses: number;
  cpu: boolean;
  place: number | null;
  rating_change: number | null;
  joined_at: string;
}

export type GroupActionBody =
  | { op: "create"; category: string; size: number; visibility?: "private" | "public"; format: MatchFormat; hostPlays?: boolean }
  | { op: "quick"; category?: string | null; size: number; format: MatchFormat }
  | { op: "join"; id: string }
  | { op: "leave"; id: string }
  | { op: "kick"; id: string; userId: string }
  | { op: "start"; id: string; deadline?: string }
  | { op: "cancel"; id: string }
  | { op: "list"; id: string; bids: GroupLine[] }
  | { op: "force"; id: string }
  | { op: "bid"; id: string; passed: boolean; amount?: number }
  | { op: "timeout"; id: string }
  | { op: "place"; id: string; slot: number };

/** The round in play in a round-by-round group (its draft history length). */
export const groupTurn = (g: Pick<GroupMatchRow, "state">) => g.state?.history.length ?? 0;

/** Whether this member still owes a move: a list (sealed) or a bid on the current player. */
export function owesMove(g: GroupMatchRow, member: Pick<GroupMemberRow, "user_id" | "submitted" | "bid_turn"> & { cpu?: boolean }): boolean {
  if (g.status !== "active" || !g.state) return false;
  if (member.cpu) return false; // the CPU bids for them
  if (g.format === "sealed") return !member.submitted;
  const seat = g.state.seats.findIndex((s) => s.userId === member.user_id);
  return groupOwing(g.state).includes(seat) && member.bid_turn !== groupTurn(g);
}

export async function groupAction(
  body: GroupActionBody
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: "Accounts aren't set up on this site." };
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { ok: false, error: "Sign in to play." };
  try {
    const res = await fetch("/api/group", {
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

/** A group match, its members, and the viewer's own list, kept live. */
export function useGroup(id: string | null, userId: string | null) {
  const [match, setMatch] = useState<GroupMatchRow | null>(null);
  const [members, setMembers] = useState<GroupMemberRow[]>([]);
  const [myList, setMyList] = useState<GroupLine[] | null>(null);
  const [myBid, setMyBid] = useState<{ turn: number; passed: boolean; amount: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!supabase || !id || !userId) return;
    const { data, error: err } = await supabase.from("group_matches").select("*").eq("id", id).maybeSingle();
    if (!data && !err) {
      // A private lobby isn't readable until you've joined: peek by id.
      const peek = await supabase.rpc("peek_group", { p_id: id });
      const row = ((peek.data as { match: GroupMatchRow; members: GroupMemberRow[] }[] | null) ?? [])[0];
      setLoading(false);
      setError(row ? null : "not_found");
      setMatch(row?.match ?? null);
      setMembers(row?.members ?? []);
      setMyList(null);
      return;
    }
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    setError(data ? null : "not_found");
    setMatch((data as GroupMatchRow | null) ?? null);
    if (!data) return;
    const { data: m } = await supabase
      .from("group_members")
      .select("user_id, name, submitted, bid_turn, misses, cpu, place, rating_change, joined_at")
      .eq("match_id", id)
      .order("joined_at", { ascending: true });
    setMembers((m ?? []) as GroupMemberRow[]);
    const row = data as GroupMatchRow;
    if (row.format !== "sealed") {
      const turn = groupTurn(row);
      const { data: bid } = await supabase
        .from("group_round_bids")
        .select("passed, amount")
        .eq("match_id", id)
        .eq("user_id", userId)
        .eq("turn", turn)
        .maybeSingle();
      setMyBid(bid ? { turn, passed: bid.passed as boolean, amount: bid.amount as number } : null);
      return;
    }
    const { data: list } = await supabase
      .from("group_lists")
      .select("list")
      .eq("match_id", id)
      .eq("user_id", userId)
      .maybeSingle();
    setMyList(((list?.list as GroupLine[] | undefined) ?? null));
  }, [id, userId]);

  useEffect(() => {
    if (!supabase || !id || !userId) return;
    const client = supabase;
    void refresh();
    const channel = client
      .channel(`group-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "group_matches", filter: `id=eq.${id}` }, () => void refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "group_members", filter: `match_id=eq.${id}` }, () => void refresh())
      .subscribe();
    const poll = setInterval(() => void refresh(), 15_000);
    return () => {
      clearInterval(poll);
      void client.removeChannel(channel);
    };
  }, [id, userId, refresh]);

  return { match, members, myList, myBid, loading, error, refresh };
}

/** The viewer's group matches (via their memberships, plus any they host without a seat), newest activity first. */
export function useMyGroups(userId: string | null) {
  const [groups, setGroups] = useState<(GroupMatchRow & { myMove: boolean })[] | null>(null);

  const refresh = useCallback(async () => {
    if (!supabase || !userId) return;
    const { data: mine } = await supabase
      .from("group_members")
      .select("match_id, user_id, submitted, bid_turn, cpu")
      .eq("user_id", userId)
      .order("joined_at", { ascending: false })
      .limit(30);
    const { data: hosting } = await supabase
      .from("group_matches")
      .select("id")
      .eq("host_id", userId)
      .eq("host_plays", false)
      .neq("status", "cancelled")
      .order("last_move_at", { ascending: false })
      .limit(10);
    const ids = Array.from(new Set([...(mine ?? []).map((m) => m.match_id as string), ...(hosting ?? []).map((h) => h.id as string)]));
    if (ids.length === 0) {
      setGroups([]);
      return;
    }
    const { data } = await supabase
      .from("group_matches")
      .select("*")
      .in("id", ids)
      .neq("status", "cancelled")
      .order("last_move_at", { ascending: false });
    setGroups(
      ((data ?? []) as GroupMatchRow[]).map((g) => {
        const me = (mine ?? []).find((m) => m.match_id === g.id);
        return { ...g, myMove: me ? owesMove(g, me as Pick<GroupMemberRow, "user_id" | "submitted" | "bid_turn">) : false };
      })
    );
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setGroups(null);
      return;
    }
    void refresh();
    const t = setInterval(() => void refresh(), 30_000);
    return () => clearInterval(t);
  }, [userId, refresh]);

  return { groups, refresh };
}
