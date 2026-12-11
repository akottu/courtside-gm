"use client";

import type { GroupLobbyMode } from "@/domain/modes/modes";

import { pollWhileVisible, refreshOnReturn } from "./pollWhileVisible";
import { requireNoActiveGame } from "./activeGame";
import { FINISH_FIRST } from "./matchClient";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { groupOwing, type GroupLine, type GroupResults, type GroupState } from "@/domain/pvp/groupDraft";
import { isUuid } from "@/domain/ids";
import { roundToPlay, type GauntletMove, type GauntletState } from "@/domain/pvp/groupGauntlet";
import type { CpuTier } from "@/domain/cpu/cpu";
import type { MatchFormat } from "@/domain/pvp/pvp";
import { supabase } from "@/data/supabase";
import type { CategoryId } from "@/domain/types";

export interface GroupMatchRow {
  id: string;
  code: string;
  category: CategoryId;
  size: number;
  host_id: string;
  host_name: string;
  /** Whether the host is also playing (false = spectator/commissioner mode). */
  host_plays: boolean;
  status: "waiting" | "active" | "done" | "cancelled";
  visibility: "private" | "public";
  pace: "async" | "live";
  /** Rows from before group formats read as sealed (the column default). */
  format: MatchFormat;
  list_deadline: string | null;
  /** Round by round: when bidding on the current player closes. */
  round_deadline: string | null;
  /** Custom deadline set by host (overrides default). */
  custom_deadline: string | null;
  /** "playoff-run" (null on rows from before modes), "gauntlet", "sealed-list" or "read-the-room". */
  mode: "playoff-run" | GroupLobbyMode | null;
  /** Playoff Run's draft. */
  state: GroupState | null;
  results: GroupResults | null;
  /** Gauntlet's rounds and everyone's runs. */
  gauntlet: GauntletState | null;
  version: number;
  last_move_at: string;
  created_at: string;
  /** Who's been invited and hasn't taken a seat (src/domain/pvp/groupInvites); missing before invites. */
  invited?: unknown;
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
  /** The rating this member ended on (db/schema/05-groups.sql; absent on older games). */
  rating_after?: number | null;
  joined_at: string;
  /** Tag Team: the member's team (0 or 1); null in other modes. */
  team?: number | null;
}

export type GroupActionBody =
  | {
      op: "create";
      mode?: "playoff-run" | GroupLobbyMode;
      category: string | null;
      size: number;
      visibility?: "private" | "public";
      format: MatchFormat;
      hostPlays?: boolean;
      customDeadlineHours?: number;
      hours?: number;
      /** Players to invite as it's made. */
      inviteeIds?: string[];
    }
  | { op: "online_lobby"; mode: GroupLobbyMode; join?: boolean }
  | { op: "join"; id: string; team?: number }
  | { op: "invite"; id: string; userIds: string[] }
  | { op: "decline_invite"; id: string }
  | { op: "leave"; id: string }
  | { op: "start"; id: string }
  | { op: "cancel"; id: string }
  | { op: "kick"; id: string; userId: string }
  | { op: "add_cpu"; id: string; difficulty?: CpuTier; team?: number }
  | { op: "team"; id: string; team: number; userId?: string }
  | { op: "tag_vs_cpus"; category?: string | null; difficulty?: CpuTier }
  | { op: "cut_vs_cpus"; category?: string | null }
  | { op: "sealed_vs_cpus"; category?: string | null; mode?: "sealed-list" | "read-the-room" }
  | { op: "set_cpu_difficulty"; id: string; userId: string; difficulty: CpuTier }
  | { op: "list"; id: string; bids: GroupLine[] }
  | { op: "force"; id: string }
  | { op: "bid"; id: string; passed: boolean; amount?: number }
  | { op: "timeout"; id: string }
  | { op: "place"; id: string; slot: number }
  | { op: "gauntlet_play"; id: string }
  | { op: "gauntlet_move"; id: string; round: number; version: number; move: GauntletMove }
  | { op: "gauntlet_close"; id: string }
  | { op: "gauntlet_round"; id: string; userId: string; round: number };

/** The round in play in a round-by-round group (its draft history length). */
export const groupTurn = (g: Pick<GroupMatchRow, "state">) => g.state?.history.length ?? 0;

/** Whether this member still owes a move: a list (sealed) or a bid on the current player. */
export function owesMove(
  g: GroupMatchRow,
  member: Pick<GroupMemberRow, "user_id" | "submitted" | "bid_turn"> & { cpu?: boolean },
): boolean {
  if (g.status !== "active") return false;
  if (member.cpu) return false; // the CPU bids for them
  if (g.mode === "gauntlet") {
    const entry = g.gauntlet?.players.find((p) => p.userId === member.user_id);
    return Boolean(g.gauntlet && entry && roundToPlay(g.gauntlet, entry) !== null);
  }
  if (!g.state) return false;
  if (g.format === "sealed") return !member.submitted;
  const seat = g.state.seats.findIndex((s) => s.userId === member.user_id);
  return groupOwing(g.state).includes(seat) && member.bid_turn !== groupTurn(g);
}

/** A bid in on the player up, from a GM you may see it for. */
export interface RoundBid {
  userId: string;
  turn: number;
  passed: boolean;
  amount: number;
}

/** Get guest session for a match from localStorage, if any. */
export function getGuestSession(matchId: string): { guestId: string; guestToken: string; name: string } | null {
  try {
    const saved = localStorage.getItem(`cgm-guest-${matchId}`);
    if (saved) return JSON.parse(saved);
  } catch {}
  return null;
}

/** Save guest session to localStorage. */
export function saveGuestSession(matchId: string, session: { guestId: string; guestToken: string; name: string }) {
  try {
    localStorage.setItem(`cgm-guest-${matchId}`, JSON.stringify(session));
  } catch {}
}

/**
 * The action that starts a group mode against CPU GMs straight away (New
 * game's Play vs the CPU), or null for a mode that isn't a group game.
 */
export function vsCpusAction(modeId: string): GroupActionBody | null {
  if (modeId === "group-gauntlet") return { op: "cut_vs_cpus", category: null };
  if (modeId === "tag-team") return { op: "tag_vs_cpus", category: null };
  if (modeId === "sealed-list" || modeId === "read-the-room")
    return { op: "sealed_vs_cpus", category: null, mode: modeId };
  return null;
}

/**
 * Run it back for a group game you played against CPUs: starts the same mode
 * against a fresh CPU field and opens it. `body` is the mode's vsCpusAction,
 * or null when there's nothing to run back (people were in it).
 */
export function useGroupRerun(body: GroupActionBody | null) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = body
    ? async () => {
        setBusy(true);
        setError(null);
        const res = await groupAction(body);
        if (!res.ok) {
          setError(res.error);
          setBusy(false);
          return;
        }
        router.push(`/group/${res.data.id as string}`);
      }
    : undefined;
  return { run, busy, error };
}

/** Starting or joining a new group game waits for an unfinished game against the CPU. */
const STARTS_A_GROUP: ReadonlySet<string> = new Set(["create", "join", "online_lobby"]);

export async function groupAction(
  body: GroupActionBody,
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; error: string }> {
  // A game against the CPU left unfinished comes first (the gate says so).
  if (STARTS_A_GROUP.has(body.op) && !requireNoActiveGame()) return { ok: false, error: FINISH_FIRST };
  const headers: Record<string, string> = { "content-type": "application/json" };

  // Try guest auth if we have a guest session for this match
  const matchId = (body as { id?: string }).id;
  const guest = matchId ? getGuestSession(matchId) : null;

  if (guest) {
    headers["x-guest-id"] = guest.guestId;
    headers["x-guest-token"] = guest.guestToken;
  } else {
    if (!supabase) return { ok: false, error: "Accounts aren't set up on this site." };
    const { getAccessToken } = await import("@/data/getAccessToken");
    const token = await getAccessToken();
    if (!token) return { ok: false, error: "Sign in to play." };
    headers["authorization"] = `Bearer ${token}`;
  }

  try {
    const res = await fetch("/api/group", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) return { ok: false, error: (json.error as string) || `Request failed (${res.status}).` };
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection." };
  }
}

/** A started group draft, read server-side for a host who isn't seated in it. */
async function fetchAsHost(id: string): Promise<{ match: GroupMatchRow; members: GroupMemberRow[] } | null> {
  try {
    const { getAccessToken } = await import("@/data/getAccessToken");
    const token = await getAccessToken();
    if (!token) return null;
    const res = await fetch("/api/group/state", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ matchId: id }),
    });
    if (!res.ok) return null;
    return (await res.json()) as { match: GroupMatchRow; members: GroupMemberRow[] };
  } catch {
    return null;
  }
}

/** A group match, its members, and the viewer's own list, kept live. */
export function useGroup(
  id: string | null,
  userId: string | null,
  guestSession?: { guestId: string; guestToken: string } | null,
) {
  const [match, setMatch] = useState<GroupMatchRow | null>(null);
  const [members, setMembers] = useState<GroupMemberRow[]>([]);
  const [myList, setMyList] = useState<GroupLine[] | null>(null);
  const [myBid, setMyBid] = useState<{ turn: number; passed: boolean; amount: number } | null>(null);
  /** Round by round: the bids in on the player up that you may see (yours and, in Tag Team, your teammates'). */
  const [roundBids, setRoundBids] = useState<RoundBid[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Guests only: the code that lets them rejoin from another device. */
  const [rejoinCode, setRejoinCode] = useState<string | null>(null);

  const isGuest = Boolean(guestSession);
  const effectiveUserId = guestSession?.guestId ?? userId;
  // A finished or cancelled group no longer changes, so the timer stops fetching it (each fetch is the
  // whole draft, and an open results tab would otherwise download it every few seconds). A guest's
  // poll looks a couple more times, for the ratings written just after the finish.
  const settledPolls = useRef(0);
  useEffect(() => {
    settledPolls.current =
      match && (match.status === "done" || match.status === "cancelled") ? settledPolls.current + 1 : 0;
  }, [match]);
  const pollable = () => settledPolls.current === 0 || (isGuest && settledPolls.current <= 2);

  // Keep guest session in a ref so the fetch callback doesn't churn on every render
  const guestRef = useRef(guestSession);
  guestRef.current = guestSession;

  // Guest refresh: polls /api/group/state with guest headers
  const refreshAsGuest = useCallback(async () => {
    const gs = guestRef.current;
    if (!id || !gs) return;
    try {
      const res = await fetch("/api/group/state", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-guest-id": gs.guestId,
          "x-guest-token": gs.guestToken,
        },
        body: JSON.stringify({ matchId: id }),
      });
      if (!res.ok) {
        setLoading(false);
        setError(res.status === 404 ? "not_found" : "Failed to load match.");
        return;
      }
      const data = (await res.json()) as {
        match: GroupMatchRow;
        members: GroupMemberRow[];
        myList?: GroupLine[] | null;
        roundBids?: { user_id: string; passed: boolean; amount: number }[];
        rejoinCode?: string;
      };
      setLoading(false);
      if (data.rejoinCode) setRejoinCode(data.rejoinCode);
      setError(null);
      setMatch(data.match);
      setMembers(data.members);
      if (data.myList !== undefined) setMyList(data.myList ?? null);
      const turn = groupTurn(data.match);
      const bids = (data.roundBids ?? []).map((r) => ({ userId: r.user_id, turn, passed: r.passed, amount: r.amount }));
      setRoundBids(bids);
      const mine = bids.find((b) => b.userId === gs.guestId);
      setMyBid(mine ? { turn, passed: mine.passed, amount: mine.amount } : null);
    } catch {
      setLoading(false);
      setError("Couldn't reach the server.");
    }
  }, [id]);

  // Authenticated refresh: direct Supabase queries
  const refreshAsUser = useCallback(async () => {
    if (!supabase || !id || !userId) return;
    const { data, error: err } = await supabase.from("group_matches").select("*").eq("id", id).maybeSingle();
    if (!data && !err) {
      // A private lobby isn't readable until you've joined: peek by id.
      const peek = await supabase.rpc("peek_group", { p_id: id });
      const row = ((peek.data as { match: GroupMatchRow; members: GroupMemberRow[] }[] | null) ?? [])[0];
      if (row) {
        setLoading(false);
        setError(null);
        setMatch(row.match);
        setMembers(row.members);
        setMyList(null);
        return;
      }
      // Past the lobby, a host without a seat can't read it directly: ask the server.
      const hosted = await fetchAsHost(id);
      setLoading(false);
      setError(hosted ? null : "not_found");
      setMatch(hosted?.match ?? null);
      setMembers(hosted?.members ?? []);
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
      .select("*")
      .eq("match_id", id)
      .order("joined_at", { ascending: true });
    const row = data as GroupMatchRow;
    const seated = (m ?? []).some((x) => x.user_id === userId);
    if (row.host_id === userId && !seated && row.status !== "waiting") {
      // Hosting without a seat: the member list may be hidden by RLS.
      const hosted = await fetchAsHost(id);
      setMembers(hosted?.members ?? ((m ?? []) as GroupMemberRow[]));
      if (hosted) setMatch(hosted.match);
      setMyList(null);
      return;
    }
    setMembers((m ?? []) as GroupMemberRow[]);
    if (row.format !== "sealed") {
      const turn = groupTurn(row);
      // Yours, and in Tag Team your teammates' (row-level security shows no one else's).
      const { data: rows } = await supabase
        .from("group_round_bids")
        .select("user_id, passed, amount")
        .eq("match_id", id)
        .eq("turn", turn);
      const bids = (rows ?? []).map((r) => ({
        userId: r.user_id as string,
        turn,
        passed: r.passed as boolean,
        amount: r.amount as number,
      }));
      setRoundBids(bids);
      const bid = bids.find((b) => b.userId === userId);
      setMyBid(bid ? { turn, passed: bid.passed, amount: bid.amount } : null);
      return;
    }
    const { data: list } = await supabase
      .from("group_lists")
      .select("list")
      .eq("match_id", id)
      .eq("user_id", userId)
      .maybeSingle();
    setMyList((list?.list as GroupLine[] | undefined) ?? null);
  }, [id, userId]);

  const refresh = useCallback(async () => {
    // A link that isn't a group id (cut short, mistyped) is simply not found.
    if (id && !isUuid(id)) {
      setLoading(false);
      setError("not_found");
      setMatch(null);
      return;
    }
    return isGuest ? refreshAsGuest() : refreshAsUser();
  }, [id, isGuest, refreshAsGuest, refreshAsUser]);

  useEffect(() => {
    if (!id || !effectiveUserId) return;
    void refresh();

    // Guests: poll only (no Supabase realtime)
    if (isGuest) {
      return pollWhileVisible(() => {
        if (pollable()) void refresh();
      }, 5_000);
    }

    // Signed in: live updates, with the timer fetching only while they're down
    const client = supabase;
    if (!client) return;
    let live = false;
    let channel: ReturnType<typeof client.channel> | null = null;
    try {
      channel = client
        .channel(`group-${id}-${Date.now()}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "group_matches", filter: `id=eq.${id}` },
          () => void refresh(),
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "group_members", filter: `match_id=eq.${id}` },
          () => void refresh(),
        )
        .subscribe((status) => {
          live = status === "SUBSCRIBED";
        });
    } catch {
      // Realtime failed: the timer below keeps the group moving.
    }
    const stopPolling = pollWhileVisible(() => {
      if (!live && pollable()) void refresh();
    }, 15_000);
    return () => {
      stopPolling();
      if (channel) void client.removeChannel(channel);
    };
    // pollable reads a ref, so it needn't restart the effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, effectiveUserId, isGuest, refresh]);

  return { match, members, myList, myBid, roundBids, loading, error, refresh, rejoinCode };
}

/** The viewer's group matches (via their memberships), newest activity first. */
/** This player's group games, refreshed every 30s (`activeOnly`: just the ones in progress). */
export function useMyGroups(userId: string | null, { activeOnly = false }: { activeOnly?: boolean } = {}) {
  const [groups, setGroups] = useState<(GroupMatchRow & { myMove: boolean })[] | null>(null);
  // Finished groups don't change: they're loaded once, and the 30s refresh fetches only the ones still going.
  const finished = useRef<GroupMatchRow[] | null>(null);
  const wasGoing = useRef<Set<string>>(new Set());

  const refresh = useCallback(async () => {
    if (!supabase || !userId) return;
    const { data: mine } = await supabase
      .from("group_members")
      .select("match_id, user_id, submitted, bid_turn, cpu")
      .eq("user_id", userId)
      .order("joined_at", { ascending: false })
      .limit(30);
    const ids = (mine ?? []).map((m) => m.match_id as string);
    if (ids.length === 0) {
      setGroups([]);
      return;
    }
    const going = activeOnly ? ["active"] : ["waiting", "active"];
    const { data } = await supabase
      .from("group_matches")
      .select("*")
      .in("id", ids)
      .in("status", going)
      .order("last_move_at", { ascending: false });
    const live = (data ?? []) as GroupMatchRow[];
    if (!activeOnly) {
      // The finished ones: on the first load, and again when one we had as going has finished since.
      const ended = Array.from(wasGoing.current).some((id) => !live.some((g) => g.id === id));
      if (finished.current === null || ended) {
        const { data: done } = await supabase
          .from("group_matches")
          .select("*")
          .in("id", ids)
          .eq("status", "done")
          .order("last_move_at", { ascending: false });
        finished.current = (done ?? []) as GroupMatchRow[];
      }
      wasGoing.current = new Set(live.map((g) => g.id));
    }
    const rows = [...live, ...(finished.current ?? [])].sort((a, b) =>
      (b.last_move_at ?? "").localeCompare(a.last_move_at ?? ""),
    );
    setGroups(
      rows.map((g) => {
        const me = (mine ?? []).find((m) => m.match_id === g.id);
        return {
          ...g,
          myMove: me ? owesMove(g, me as Pick<GroupMemberRow, "user_id" | "submitted" | "bid_turn">) : false,
        };
      }),
    );
  }, [userId, activeOnly]);

  useEffect(() => {
    if (!userId) {
      setGroups(null);
      return;
    }
    void refresh();
    return refreshOnReturn(() => void refresh());
  }, [userId, refresh]);

  return { groups, refresh };
}
