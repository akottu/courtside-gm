import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { authedUser, displayName, HttpError } from "@/lib/apiServer";
import { notify } from "@/lib/notify";
import { allPoolIds, isValidPoolId, getPool } from "@/lib/pools";
import { canUserPlayPool } from "@/lib/serverPoolCheck";
import {
  allPassList,
  createGroupDraft,
  GROUP_MAX,
  GROUP_MIN,
  groupCurrentPlayer,
  groupOpenSlots,
  groupOwing,
  groupRatingChanges,
  groupToPlace,
  placeGroupPick,
  playBracket,
  resolveGroupDraft,
  resolveGroupRound,
  startGroupRounds,
  validateGroupList,
  type GroupAction,
  type GroupLine,
  type GroupResults,
  type GroupState,
} from "@/lib/groupDraft";
import {
  ASYNC_LOBBY_MS,
  ASYNC_MOVE_MS,
  ELO_START,
  FORFEIT_AFTER_MS,
  LIVE_BID_SECONDS,
  LIVE_LIST_MINUTES,
  LIVE_LOBBY_MS,
  makeJoinCode,
  missesToTakeover,
  type MatchFormat,
} from "@/lib/pvp";
import { getCpuBid, generateCpuSealedList } from "@/lib/cpu";
import { withSeed } from "@/lib/pvpEngine";
import { getAdminClient } from "@/lib/supabaseAdmin";
import { ROSTER_SIZE, type CategoryId } from "@/lib/types";
import type { CpuDifficulty } from "@/lib/cpu";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Extract CPU difficulty from its user_id (e.g. "cpu-hard-<uuid>" → "hard"). */
function cpuDifficultyOf(userId: string): CpuDifficulty {
  if (userId.startsWith("cpu-easy-")) return "easy";
  if (userId.startsWith("cpu-hard-")) return "hard";
  return "medium";
}

// Group matches. Same model as /api/match: every write is checked and made
// here with the service role, and lists and bids are readable only by their
// owner. Sealed: the draft resolves once every list is in, or once the clock
// runs out (anyone missing passes on everyone). Round by round (async or
// live): each player resolves once every GM who owes a bid has bid, or once
// the clock runs out (anyone missing passes on that player).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_RETRIES = 5;
const RATING_FORMAT = "group";

type Body =
  | { op: "create"; category: string; size: number; visibility?: string; format?: string; pace?: string; hostPlays?: boolean; customDeadlineHours?: number }
  | { op: "quick"; category?: string | null; size: number; format?: string; pace?: string }
  | { op: "join"; id: string }
  | { op: "leave"; id: string }
  | { op: "start"; id: string }
  | { op: "cancel"; id: string }
  | { op: "kick"; id: string; userId: string }
  | { op: "add_cpu"; id: string; difficulty?: "easy" | "medium" | "hard" }
  | { op: "set_cpu_difficulty"; id: string; userId: string; difficulty: "easy" | "medium" | "hard" }
  | { op: "list"; id: string; bids: unknown }
  | { op: "force"; id: string }
  | { op: "bid"; id: string; passed: boolean; amount?: number }
  | { op: "timeout"; id: string }
  | { op: "place"; id: string; slot: number };

// Older clients send only a pace; "live" then meant live sealed lists.
function formatOf(body: { format?: string; pace?: string }): MatchFormat {
  if (body.format === "sealed" || body.format === "rounds" || body.format === "live") return body.format;
  return "sealed";
}

interface GroupRow {
  id: string;
  code: string;
  category: CategoryId;
  size: number;
  host_id: string;
  host_plays: boolean;
  status: "waiting" | "active" | "done" | "cancelled";
  pace: "async" | "live";
  format: MatchFormat;
  list_deadline: string | null;
  round_deadline: string | null;
  custom_deadline: string | null;
  state: GroupState | null;
  version: number;
  last_move_at: string;
}
interface MemberRow {
  user_id: string;
  name: string;
  submitted: boolean;
  bid_turn: number | null;
  /** Missed bid clocks in a row; the CPU plays the seat at MISSES_TO_TAKEOVER. */
  misses: number;
  /** The CPU is bidding for this GM until they bid again. */
  cpu: boolean;
  joined_at: string;
}

async function load(db: SupabaseClient, id: string) {
  if (typeof id !== "string" || id.length > 64) throw new HttpError(400, "Bad match id.");
  const { data, error } = await db.from("group_matches").select("*").eq("id", id).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!data) throw new HttpError(404, "Match not found.");
  const { data: members } = await db
    .from("group_members")
    .select("user_id, name, submitted, bid_turn, misses, cpu, joined_at")
    .eq("match_id", id)
    .order("joined_at", { ascending: true });
  return { match: data as GroupRow, members: (members ?? []) as MemberRow[] };
}

async function seedOf(db: SupabaseClient, id: string): Promise<string> {
  const { data } = await db.from("group_secrets").select("seed").eq("match_id", id).maybeSingle();
  if (!data) throw new HttpError(500, "Match is missing its seed.");
  return data.seed as string;
}

async function write(db: SupabaseClient, match: GroupRow, patch: Record<string, unknown>): Promise<boolean> {
  const { data, error } = await db
    .from("group_matches")
    .update({ ...patch, version: match.version + 1, last_move_at: new Date().toISOString() })
    .eq("id", match.id)
    .eq("version", match.version)
    .select("id");
  if (error) throw new HttpError(500, error.message);
  return (data ?? []).length === 1;
}

const roundClock = (match: Pick<GroupRow, "format">) =>
  new Date(Date.now() + (match.format === "live" ? LIVE_BID_SECONDS * 1000 : ASYNC_MOVE_MS)).toISOString();

/** Starts the draft with whoever has joined, in join order. */
async function start(db: SupabaseClient, match: GroupRow, members: MemberRow[]): Promise<boolean> {
  const seed = await seedOf(db, match.id);
  const rounds = match.format !== "sealed";
  const state = withSeed(seed, () => {
    const draft = createGroupDraft(match.category, getPool(match.category), members.map((m) => ({ userId: m.user_id, name: m.name })));
    return rounds ? startGroupRounds(draft) : draft;
  });
  if (rounds) return write(db, match, { status: "active", state, size: members.length, round_deadline: roundClock(match) });
  // Sealed: a day to get lists in (minutes, for the old live sealed groups).
  const ms = match.pace === "live" ? LIVE_LIST_MINUTES * 60_000 : ASYNC_MOVE_MS;
  const ok = await write(db, match, { status: "active", state, size: members.length, list_deadline: new Date(Date.now() + ms).toISOString() });
  if (!ok) return false;

  // Auto-submit sealed lists for CPU seats
  const cpuMembers = members.filter((m) => m.cpu);
  if (cpuMembers.length > 0) {
    for (const cpu of cpuMembers) {
      const seatIndex = state.seats.findIndex((s) => s.userId === cpu.user_id);
      if (seatIndex < 0) continue;
      const list = withSeed(seed, () => generateCpuSealedList(state, seatIndex, cpuDifficultyOf(cpu.user_id)));
      await db.from("group_lists").insert({ match_id: match.id, user_id: cpu.user_id, list });
      await db.from("group_members").update({ submitted: true }).eq("match_id", match.id).eq("user_id", cpu.user_id);
    }
  }
  return true;
}

/** Rates a finished group and records everyone's place. Runs once, by whoever won the final write. */
async function rateGroup(
  db: SupabaseClient,
  match: GroupRow,
  final: GroupState,
  results: GroupResults,
  cpuIds: Set<string> = new Set()
): Promise<void> {
  const ids = final.seats.map((s) => s.userId);
  const { data: current } = await db
    .from("ratings")
    .select("user_id, rating, wins, losses")
    .eq("format", RATING_FORMAT)
    .in("user_id", ids);
  const cur = (id: string) =>
    (current ?? []).find((r) => r.user_id === id) ?? { rating: ELO_START, wins: 0, losses: 0 };
  // A seat the CPU was playing at the end can lose rating but never gain it.
  const changes = groupRatingChanges(results, (seat) => cur(ids[seat]).rating as number).map((c, seat) =>
    cpuIds.has(ids[seat]) ? Math.min(0, c) : c
  );
  const upserts = ids.map((id, seat) => {
    const c = cur(id);
    const won = results.champion === seat;
    return {
      user_id: id,
      format: RATING_FORMAT,
      rating: (c.rating as number) + changes[seat],
      wins: (c.wins as number) + (won ? 1 : 0),
      losses: (c.losses as number) + (won ? 0 : 1),
      updated_at: new Date().toISOString(),
    };
  });
  const { error } = await db.from("ratings").upsert(upserts, { onConflict: "user_id,format" });
  if (error) console.warn("[group] couldn't update ratings:", error.message);
  for (let seat = 0; seat < ids.length; seat++) {
    await db
      .from("group_members")
      .update({ place: results.place[seat], rating_change: changes[seat] })
      .eq("match_id", match.id)
      .eq("user_id", ids[seat]);
  }

  // Award coins based on placement (skip CPU seats)
  for (let seat = 0; seat < ids.length; seat++) {
    if (cpuIds.has(ids[seat])) continue;
    const place = results.place[seat];
    // PvP base: winner gets 500, everyone else 100
    let coins = place === 1 ? 500 : 100;
    // Placement bonuses for groups: 2nd gets extra, 3rd-4th modest
    if (ids.length >= 4) {
      if (place === 1) coins += 200;     // group winner bonus
      else if (place === 2) coins += 100; // runner-up bonus
    }
    void db.rpc("award_coins_server", { uid: ids[seat], amount: coins }).then(null, () => {});
  }

  // Notify all human players the group draft is done
  const championName = final.seats[results.champion]?.name ?? "???";
  for (let seat = 0; seat < ids.length; seat++) {
    if (cpuIds.has(ids[seat])) continue;
    const place = results.place[seat];
    const placeLabel = place === 1 ? "1st" : place === 2 ? "2nd" : place === 3 ? "3rd" : `${place}th`;
    notify(
      ids[seat],
      "match_complete",
      place === 1 ? `You won the group draft!` : `Group draft finished — you placed ${placeLabel}`,
      place === 1 ? undefined : `${championName} took 1st`,
      `/group/${match.id}`
    );
  }

  // Fire-and-forget: regenerate AI titles for human players
  for (const id of ids) {
    if (cpuIds.has(id)) continue;
    void fetch(new URL("/api/generate-title", process.env.NEXT_PUBLIC_SITE_URL ?? "https://courtsidegm.com"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: id }),
    }).catch(() => {});
  }
}

/**
 * Round by round: resolves the current player once every GM who owes a bid
 * has one in (or, with `timeUp`, with whatever is in). Retries on a lost
 * version race; a no-op if someone else already resolved this round.
 */
async function resolveRoundIfReady(db: SupabaseClient, id: string, firstTurn: number, timeUp: boolean): Promise<void> {
  let turn = firstTurn;
  let late = timeUp;
  for (let i = 0; i < MAX_RETRIES + 40; i++) {
    const { match, members } = await load(db, id);
    const state = match.state;
    if (match.status !== "active" || !state || state.done || state.history.length !== turn) return;
    const cpuIds = new Set(members.filter((m) => m.cpu).map((m) => m.user_id));
    if (cpuIds.size === members.length) {
      // Nobody is left at the table: call it off rather than let the CPU play itself.
      await write(db, match, { status: "cancelled", round_deadline: null });
      return;
    }
    const { data: rows } = await db
      .from("group_round_bids")
      .select("user_id, passed, amount")
      .eq("match_id", id)
      .eq("turn", turn);
    const player = groupCurrentPlayer(state);
    const actions: Record<number, GroupAction | undefined> = {};
    for (const seat of groupOwing(state)) {
      const s = state.seats[seat];
      const b = (rows ?? []).find((r) => r.user_id === s.userId);
      if (b) actions[seat] = { passed: b.passed as boolean, amount: b.amount as number };
      else if (cpuIds.has(s.userId) && player) {
        // The CPU bids for a GM who went quiet, with the vs CPU game's logic.
        const d = getCpuBid({ player, budget: s.budget, slotsRemaining: groupOpenSlots(state, seat), difficulty: cpuDifficultyOf(s.userId) });
        actions[seat] = { passed: d.passed, amount: d.passed ? 0 : Math.min(s.budget, Math.max(0, Math.round(d.amount))) };
      }
    }
    if (!late && groupOwing(state).some((seat) => !actions[seat])) return;
    const seed = await seedOf(db, id);
    const { next, results } = withSeed(seed, () => {
      const next = resolveGroupRound(state, actions);
      return { next, results: next.done ? playBracket(next) : null };
    });
    if (results) {
      if (await write(db, match, { status: "done", state: next, results, round_deadline: null })) {
        await rateGroup(db, match, next, results, cpuIds);
        return;
      }
      continue;
    }
    if (!(await write(db, match, { state: next, round_deadline: roundClock(match) }))) continue; // lost a race: retry
    // If only CPU-played seats owe the next player, play it straight away.
    const owingNext = groupOwing(next);
    if (owingNext.length === 0 || !owingNext.every((seat) => cpuIds.has(next.seats[seat].userId))) return;
    turn = next.history.length;
    late = false;
  }
}

/** Plays the draft and the bracket once every list is in (or forced), then rates it. */
async function resolve(db: SupabaseClient, match: GroupRow, members: MemberRow[], force: boolean): Promise<void> {
  const state = match.state;
  if (match.status !== "active" || !state) return;
  if (!force && !members.every((m) => m.submitted)) return;
  const { data: rows } = await db.from("group_lists").select("user_id, list").eq("match_id", match.id);
  const lists: GroupLine[][] = state.seats.map(
    (seat) => ((rows ?? []).find((r) => r.user_id === seat.userId)?.list as GroupLine[] | undefined) ?? allPassList(state)
  );
  const seed = await seedOf(db, match.id);
  const { final, results } = withSeed(seed, () => {
    const final = resolveGroupDraft(state, lists);
    return { final, results: playBracket(final) };
  });
  if (!(await write(db, match, { status: "done", state: final, results }))) return; // someone else resolved it
  await rateGroup(db, match, final, results);
}

async function handle(db: SupabaseClient, userId: string, body: Body): Promise<Record<string, unknown>> {
  switch (body.op) {
    case "create": {
      if (!isValidPoolId(body.category)) throw new HttpError(400, "Unknown game type.");
      if (!(await canUserPlayPool(db, userId, body.category))) throw new HttpError(403, "You haven't unlocked that pool yet.");
      const size = Number(body.size);
      const poolPlayers = getPool(body.category);
      const cap = Math.min(GROUP_MAX, Math.floor(poolPlayers.length / ROSTER_SIZE));
      if (!Number.isInteger(size) || size < GROUP_MIN || size > cap) {
        throw new HttpError(400, `This pool supports ${GROUP_MIN} to ${cap} GMs.`);
      }
      const name = await displayName(db, userId);
      const visibility = body.visibility === "public" ? "public" : "private";
      const format = formatOf(body);
      const pace = format === "live" ? "live" : "async";
      const hostPlays = body.hostPlays !== false; // default true
      const customDeadline = body.customDeadlineHours
        ? new Date(Date.now() + body.customDeadlineHours * 3600_000).toISOString()
        : null;
      for (let attempt = 0; attempt < 4; attempt++) {
        const { data, error } = await db
          .from("group_matches")
          .insert({
            code: makeJoinCode(), category: body.category, size, visibility, pace, format,
            host_id: userId, host_name: name, host_plays: hostPlays,
            ...(customDeadline ? { custom_deadline: customDeadline } : {}),
          })
          .select("id, code")
          .single();
        if (error?.code === "23505") continue;
        if (error || !data) throw new HttpError(500, error?.message ?? "Couldn't create the match.");
        const secret = await db.from("group_secrets").insert({ match_id: data.id, seed: randomUUID() });
        if (secret.error) {
          await db.from("group_matches").delete().eq("id", data.id);
          throw new HttpError(500, secret.error.message);
        }
        // Only add the host as a member if they're playing
        if (hostPlays) {
          const member = await db.from("group_members").insert({ match_id: data.id, user_id: userId, name });
          if (member.error) {
            await db.from("group_matches").delete().eq("id", data.id);
            throw new HttpError(500, member.error.message);
          }
        }
        return { id: data.id, code: data.code, hostPlays };
      }
      throw new HttpError(500, "Couldn't create the match. Try again.");
    }

    case "quick": {
      const format = formatOf(body);
      const pace = format === "live" ? "live" : "async";
      const size = Number(body.size);
      if (body.category && !isValidPoolId(body.category)) throw new HttpError(400, "Unknown game type.");
      const since = new Date(Date.now() - (pace === "live" ? LIVE_LOBBY_MS : ASYNC_LOBBY_MS)).toISOString();
      let q = db
        .from("group_matches")
        .select("id")
        .eq("status", "waiting")
        .eq("visibility", "public")
        .eq("format", format)
        .eq("size", size)
        .neq("host_id", userId)
        .gte("created_at", since)
        .order("created_at", { ascending: true })
        .limit(5);
      if (body.category) q = q.eq("category", body.category);
      const { data: open } = await q;
      for (const row of open ?? []) {
        try {
          const joined = await handle(db, userId, { op: "join", id: row.id as string });
          return { ...joined, joined: true };
        } catch {
          // Full or started by now; try the next one.
        }
      }
      const pools = allPoolIds().filter((id) => {
        const p = getPool(id);
        return Math.floor(p.length / ROSTER_SIZE) >= size;
      });
      const category = body.category ?? pools[Math.floor(Math.random() * pools.length)];
      const created = await handle(db, userId, { op: "create", category, size, visibility: "public", format });
      return { ...created, joined: false };
    }

    case "join": {
      const { match, members } = await load(db, body.id);
      if (members.some((m) => m.user_id === userId)) return { id: match.id };
      if (match.status !== "waiting") throw new HttpError(400, "This draft has already started.");
      if (members.length >= match.size) throw new HttpError(400, "This match is full.");
      const joinerName = await displayName(db, userId);
      const ins = await db.from("group_members").insert({ match_id: match.id, user_id: userId, name: joinerName });
      if (ins.error && ins.error.code !== "23505") throw new HttpError(500, ins.error.message);
      // Notify the host that someone joined their group
      if (match.host_id && match.host_id !== userId) {
        notify(match.host_id, "group_invite", `${joinerName} joined your group draft`, `${members.length + 1}/${match.size} GMs`, `/group/${match.id}`);
      }
      // Bump the version so everyone's lobby refreshes, and start once full.
      // Host-only lobbies don't auto-start — the host manually starts.
      for (let i = 0; i < MAX_RETRIES; i++) {
        const fresh = await load(db, body.id);
        if (fresh.match.status !== "waiting") break;
        if (fresh.members.length > fresh.match.size) {
          // Lost a race for the last seat: take ourselves back out.
          await db.from("group_members").delete().eq("match_id", match.id).eq("user_id", userId);
          throw new HttpError(400, "This match just filled up.");
        }
        const ok =
          fresh.members.length === fresh.match.size && fresh.match.host_plays
            ? await start(db, fresh.match, fresh.members)
            : await write(db, fresh.match, {});
        if (ok) break;
      }
      // The host may have started the draft between our join and now.
      const after = await load(db, body.id);
      if (after.match.state && !after.match.state.seats.some((seat) => seat.userId === userId)) {
        await db.from("group_members").delete().eq("match_id", match.id).eq("user_id", userId);
        throw new HttpError(400, "The draft started just before you joined.");
      }
      return { id: match.id };
    }

    case "leave": {
      const { match } = await load(db, body.id);
      if (match.status !== "waiting") throw new HttpError(400, "You can only leave before the draft starts.");
      await db.from("group_members").delete().eq("match_id", match.id).eq("user_id", userId);
      await write(db, match, {});
      return { ok: true };
    }

    case "kick": {
      const { match, members } = await load(db, body.id);
      if (match.host_id !== userId) throw new HttpError(403, "Only the host can kick members.");
      if (match.status !== "waiting") throw new HttpError(400, "You can only kick before the draft starts.");
      if (body.userId === userId) throw new HttpError(400, "You can't kick yourself.");
      if (!members.some((m) => m.user_id === body.userId)) throw new HttpError(404, "That player isn't in this match.");
      await db.from("group_members").delete().eq("match_id", match.id).eq("user_id", body.userId);
      await write(db, match, {});
      return { ok: true };
    }

    case "start": {
      const { match, members } = await load(db, body.id);
      if (match.host_id !== userId) throw new HttpError(403, "Only the host can start the draft.");
      if (match.status !== "waiting") throw new HttpError(400, "This draft has already started.");
      if (members.length < GROUP_MIN) throw new HttpError(400, `You need at least ${GROUP_MIN} GMs to start.`);
      if (!(await start(db, match, members))) throw new HttpError(409, "Someone just joined. Try again.");
      return { ok: true };
    }

    case "cancel": {
      const { match } = await load(db, body.id);
      if (match.host_id !== userId || match.status !== "waiting") throw new HttpError(400, "Only the host can cancel, before the draft starts.");
      await write(db, match, { status: "cancelled" });
      return { ok: true };
    }

    case "add_cpu": {
      const { match, members } = await load(db, body.id);
      if (match.host_id !== userId) throw new HttpError(403, "Only the host can add CPUs.");
      if (match.status !== "waiting") throw new HttpError(400, "Draft has already started.");
      if (members.length >= match.size) throw new HttpError(400, "This match is full.");
      const difficulty = body.difficulty ?? "medium";
      const cpuCount = members.filter((m) => m.cpu).length;
      const diffLabel = difficulty === "easy" ? "Easy" : difficulty === "hard" ? "Hard" : "Med";
      const cpuName = `CPU ${cpuCount + 1} (${diffLabel})`;
      const cpuId = `cpu-${difficulty}-${randomUUID()}`;
      await db.from("group_members").insert({ match_id: match.id, user_id: cpuId, name: cpuName, cpu: true });
      await write(db, match, {});
      return { ok: true };
    }

    case "set_cpu_difficulty": {
      const { match, members } = await load(db, body.id);
      if (match.host_id !== userId) throw new HttpError(403, "Only the host can change CPU difficulty.");
      if (match.status !== "waiting") throw new HttpError(400, "Draft has already started.");
      const cpu = members.find((m) => m.user_id === body.userId && m.cpu);
      if (!cpu) throw new HttpError(404, "CPU not found.");
      const difficulty = body.difficulty;
      // Extract the CPU number from the old name (e.g. "CPU 3 (Med)" → 3)
      const num = cpu.name.match(/^CPU (\d+)/)?.[1] ?? "1";
      const diffLabel = difficulty === "easy" ? "Easy" : difficulty === "hard" ? "Hard" : "Med";
      const newName = `CPU ${num} (${diffLabel})`;
      // Build new user_id with updated difficulty prefix, keeping the UUID
      const uuid = body.userId.replace(/^cpu-(easy|medium|hard)-/, "");
      const newId = `cpu-${difficulty}-${uuid}`;
      await db.from("group_members").update({ user_id: newId, name: newName }).eq("match_id", match.id).eq("user_id", body.userId);
      await write(db, match, {});
      return { ok: true };
    }

    case "list": {
      const { match, members } = await load(db, body.id);
      const me = members.find((m) => m.user_id === userId);
      if (!me) throw new HttpError(403, "You're not in this match.");
      if (match.status !== "active" || !match.state) throw new HttpError(400, "This match isn't taking lists.");
      if (match.format !== "sealed") throw new HttpError(400, "This draft is played round by round.");
      let list: GroupLine[];
      try {
        list = validateGroupList(match.state, body.bids);
      } catch (err) {
        throw new HttpError(400, (err as Error).message);
      }
      // Upsert: allow re-submission (adjust bids) before the draft resolves
      const ups = await db.from("group_lists").upsert(
        { match_id: match.id, user_id: userId, list },
        { onConflict: "match_id,user_id" }
      );
      if (ups.error) throw new HttpError(500, ups.error.message);
      if (!me.submitted) {
        await db.from("group_members").update({ submitted: true }).eq("match_id", match.id).eq("user_id", userId);
      }
      for (let i = 0; i < MAX_RETRIES; i++) {
        const fresh = await load(db, body.id);
        if (fresh.match.status !== "active") break;
        if (!fresh.members.every((m) => m.submitted)) {
          if (await write(db, fresh.match, {})) break; // just announce the submission
          continue;
        }
        await resolve(db, fresh.match, fresh.members, false);
        break;
      }
      return { ok: true };
    }

    case "force": {
      const { match, members } = await load(db, body.id);
      const me = members.find((m) => m.user_id === userId);
      // A host without a seat can play it out once the list clock runs out.
      const hostOnly = !me && match.host_id === userId;
      if (!me && !hostOnly) throw new HttpError(403, "You're not in this match.");
      if (match.status !== "active") throw new HttpError(400, "This match isn't in progress.");
      if (match.format !== "sealed") throw new HttpError(400, "This draft is played round by round.");
      if (hostOnly) {
        if (!match.list_deadline || Date.now() < new Date(match.list_deadline).getTime()) {
          throw new HttpError(400, "The clock hasn't run out yet.");
        }
      } else if (match.list_deadline) {
        // Once the list clock runs out: anyone in a live group, anyone who
        // has submitted in an async one (so the late GM can still submit
        // until someone calls it).
        if (Date.now() < new Date(match.list_deadline).getTime()) throw new HttpError(400, "The clock hasn't run out yet.");
        if (match.pace !== "live" && !me!.submitted) throw new HttpError(403, "Submit your own list first.");
      } else {
        // Groups started before lists had a clock.
        if (!me!.submitted) throw new HttpError(403, "Submit your own list first.");
        if (Date.now() - new Date(match.last_move_at).getTime() < FORFEIT_AFTER_MS) {
          throw new HttpError(400, "You can play it out without the missing lists 72 hours after the last submission.");
        }
      }
      await resolve(db, match, members, true);
      return { ok: true };
    }

    case "bid": {
      const { match, members } = await load(db, body.id);
      const me = members.find((m) => m.user_id === userId);
      if (!me) throw new HttpError(403, "You're not in this match.");
      const state = match.state;
      if (match.format === "sealed") throw new HttpError(400, "This draft uses sealed lists.");
      if (match.status !== "active" || !state || state.done) throw new HttpError(400, "This draft isn't taking bids.");
      const seat = state.seats.findIndex((s) => s.userId === userId);
      const turn = state.history.length;
      if (!groupOwing(state).includes(seat)) {
        throw new HttpError(400, state.seats[seat].budget <= 0 ? "You're out of budget, so you bid $0 automatically." : "Your roster is full.");
      }
      if (me.bid_turn === turn) throw new HttpError(409, "You've already bid on this player.");
      const toPlace = groupToPlace(state, seat);
      if (toPlace) throw new HttpError(400, `Put ${toPlace.player.name} in a roster slot first.`);
      const budget = state.seats[seat].budget;
      const amount = body.passed ? 0 : Number(body.amount);
      if (!body.passed && (!Number.isInteger(amount) || amount < 0 || amount > budget)) {
        throw new HttpError(400, `Bid must be a whole number from $0 to $${budget}.`);
      }
      const ins = await db.from("group_round_bids").insert({ match_id: match.id, user_id: userId, turn, passed: Boolean(body.passed), amount });
      if (ins.error?.code === "23505") throw new HttpError(409, "You've already bid on this player.");
      if (ins.error) throw new HttpError(500, ins.error.message);
      // Bidding puts a GM back in charge of their seat and clears their misses.
      await db.from("group_members").update({ bid_turn: turn, misses: 0, cpu: false }).eq("match_id", match.id).eq("user_id", userId);
      await resolveRoundIfReady(db, match.id, turn, false);
      return { ok: true };
    }

    case "place": {
      // Round by round: slot a player you won. Nobody else waits on this.
      for (let i = 0; i < MAX_RETRIES; i++) {
        const { match, members } = await load(db, body.id);
        if (!members.some((m) => m.user_id === userId)) throw new HttpError(403, "You're not in this match.");
        const state = match.state;
        if (match.format === "sealed" || match.status !== "active" || !state || state.done) {
          throw new HttpError(400, "Nothing to place right now.");
        }
        const seat = state.seats.findIndex((s) => s.userId === userId);
        let next: GroupState;
        try {
          next = placeGroupPick(state, seat, Number(body.slot));
        } catch (err) {
          throw new HttpError(400, (err as Error).message);
        }
        if (await write(db, match, { state: next })) {
          await db.from("group_members").update({ misses: 0, cpu: false }).eq("match_id", match.id).eq("user_id", userId);
          return { ok: true };
        }
      }
      throw new HttpError(409, "The draft changed. Try again.");
    }

    case "timeout": {
      const { match, members } = await load(db, body.id);
      const me = members.find((m) => m.user_id === userId);
      if (!me) throw new HttpError(403, "You're not in this match.");
      const state = match.state;
      if (match.format === "sealed" || match.status !== "active" || !state || state.done) return { ok: true };
      if (!match.round_deadline || Date.now() < new Date(match.round_deadline).getTime()) {
        throw new HttpError(400, "The clock hasn't run out yet.");
      }
      const turn = state.history.length;
      if (match.format !== "live") {
        // Async: the GMs who are late can still bid until someone else calls it.
        const seat = state.seats.findIndex((s) => s.userId === userId);
        if (groupOwing(state).includes(seat) && me.bid_turn !== turn) throw new HttpError(403, "Make your own bid first.");
      }
      // Count a miss against every GM who owed a bid and didn't make one; enough
      // in a row and the CPU bids for them until they come back. (A rare double
      // count if two GMs call time at once is harmless.)
      const late = groupOwing(state)
        .map((s) => members.find((m) => m.user_id === state.seats[s].userId))
        .filter((m): m is MemberRow => Boolean(m) && m!.bid_turn !== turn && !m!.cpu);
      const limit = missesToTakeover(match.format);
      for (const m of late) {
        const misses = (m.misses ?? 0) + 1;
        await db
          .from("group_members")
          .update({ misses, ...(misses >= limit ? { cpu: true } : {}) })
          .eq("match_id", match.id)
          .eq("user_id", m.user_id);
      }
      await resolveRoundIfReady(db, match.id, turn, true);
      return { ok: true };
    }

    default:
      throw new HttpError(400, "Unknown action.");
  }
}

/** Authenticate as a real user (JWT) or a guest (X-Guest-Id + X-Guest-Token headers). */
async function authedUserOrGuest(db: SupabaseClient, request: Request): Promise<string> {
  // Try guest auth first (cheaper — no Supabase auth call)
  const guestId = request.headers.get("x-guest-id");
  const guestToken = request.headers.get("x-guest-token");
  if (guestId && guestToken && guestId.startsWith("guest-")) {
    const { data } = await db.from("guest_tokens").select("guest_id").eq("guest_id", guestId).eq("token", guestToken).maybeSingle();
    if (data) return guestId;
    throw new HttpError(401, "Invalid guest session.");
  }
  // Fall back to real user auth
  const user = await authedUser(db, request);
  return user.id;
}

export async function POST(request: Request) {
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "Group matches aren't set up on this server yet." }, { status: 503 });
  try {
    const userId = await authedUserOrGuest(db, request);
    const body = (await request.json().catch(() => null)) as Body | null;
    if (!body || typeof body !== "object" || typeof (body as { op?: unknown }).op !== "string") {
      throw new HttpError(400, "Bad request.");
    }
    // Guests can only join/leave/bid/list/place — not create/start/cancel/kick
    if (userId.startsWith("guest-") && ["create", "quick", "start", "cancel", "kick"].includes(body.op)) {
      throw new HttpError(403, "Guests can't do that. Sign in to create or manage games.");
    }
    return NextResponse.json(await handle(db, userId, body));
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[group] unexpected error:", err);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}
