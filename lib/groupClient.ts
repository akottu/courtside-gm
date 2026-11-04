"use client";

import { useCallback, useEffect, useState } from "react";
import type { GroupLine, GroupResults, GroupState } from "./groupDraft";
import { supabase } from "./supabase";
import type { CategoryId } from "./types";

export interface GroupMatchRow {
  id: string;
  code: string;
  category: CategoryId;
  size: number;
  host_id: string;
  host_name: string;
  status: "waiting" | "active" | "done" | "cancelled";
  visibility: "private" | "public";
  pace: "async" | "live";
  list_deadline: string | null;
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
  place: number | null;
  rating_change: number | null;
  joined_at: string;
}

export type GroupActionBody =
  | { op: "create"; category: string; size: number; visibility?: "private" | "public"; pace?: "async" | "live" }
  | { op: "quick"; category?: string | null; size: number; pace?: "async" | "live" }
  | { op: "join"; id: string }
  | { op: "leave"; id: string }
  | { op: "start"; id: string }
  | { op: "cancel"; id: string }
  | { op: "list"; id: string; bids: GroupLine[] }
  | { op: "force"; id: string };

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
      .select("user_id, name, submitted, place, rating_change, joined_at")
      .eq("match_id", id)
      .order("joined_at", { ascending: true });
    setMembers((m ?? []) as GroupMemberRow[]);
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

  return { match, members, myList, loading, error, refresh };
}

/** The viewer's group matches (via their memberships), newest activity first. */
export function useMyGroups(userId: string | null) {
  const [groups, setGroups] = useState<(GroupMatchRow & { mySubmitted: boolean })[] | null>(null);

  const refresh = useCallback(async () => {
    if (!supabase || !userId) return;
    const { data: mine } = await supabase
      .from("group_members")
      .select("match_id, submitted")
      .eq("user_id", userId)
      .order("joined_at", { ascending: false })
      .limit(30);
    const ids = (mine ?? []).map((m) => m.match_id as string);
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
      ((data ?? []) as GroupMatchRow[]).map((g) => ({
        ...g,
        mySubmitted: Boolean((mine ?? []).find((m) => m.match_id === g.id)?.submitted),
      }))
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
