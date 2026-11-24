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
  bracketPlaces,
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
  FORFEIT_AFTER_MS,
  LIVE_BID_SECONDS,
  LIVE_LIST_MINUTES,
  LIVE_LOBBY_MS,
  makeJoinCode,
  missesToTakeover,
  type MatchFormat,
} from "@/lib/pvp";
import { getCpuBid, generateCpuSealedList } from "@/lib/cpu";
import { gauntletClose, gauntletMove, gauntletPlay, gauntletRound, pickGauntletRounds, startGauntlet } from "@/lib/groupGauntletServer";
import { GROUP_RATING_KEYS } from "@/lib/groupRatings";
import {
  cpuDifficultyOf,
  groupModeOf,
  groupSeedOf as seedOf,
  isCpuSeat,
  loadGroup as load,
  MAX_RETRIES,
  settleGroup,
  writeGroup as write,
  type GroupRow,
  type MemberRow,
} from "@/lib/groupServer";
import { withSeed } from "@/lib/pvpEngine";
import { getAdminClient } from "@/lib/supabaseAdmin";
import { ROSTER_SIZE } from "@/lib/types";
import type { SupabaseClient } from "@supabase/supabase-js";

// Group matches. Same model as /api/match: every write is checked and made
// here with the service role, and lists and bids are readable only by their
// owner. Sealed: the draft resolves once every list is in, or once the clock
// runs out (anyone missing passes on everyone). Round by round (async or
// live): each player resolves once every GM who owes a bid has bid, or once
// the clock runs out (anyone missing passes on that player).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";


type Body =
  | { op: "create"; mode?: string; category: string | null; size: number; visibility?: string; format?: string; pace?: string; hostPlays?: boolean; customDeadlineHours?: number }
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
  | { op: "place"; id: string; slot: number }
  | { op: "gauntlet_play"; id: string }
  | { op: "gauntlet_move"; id: string; round: number; version: number; move: unknown }
  | { op: "gauntlet_close"; id: string }
  | { op: "gauntlet_round"; id: string; userId: string; round: number };

// Older clients send only a pace; "live" then meant live sealed lists.
function formatOf(body: { format?: string; pace?: string }): MatchFormat {
  if (body.format === "sealed" || body.format === "rounds" || body.format === "live") return body.format;
  return "sealed";
}


const roundClock = (match: Pick<GroupRow, "format">) =>
  new Date(Date.now() + (match.format === "live" ? LIVE_BID_SECONDS * 1000 : ASYNC_MOVE_MS)).toISOString();

/** Starts the draft with whoever has joined, in join order. */
async function start(db: SupabaseClient, match: GroupRow, members: MemberRow[]): Promise<boolean> {
  if (groupModeOf(match) === "gauntlet") return startGauntlet(db, match, members);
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

/**
 * Settles a finished Playoff Run, once, by whoever won the final write. The
 * humans are rated against each other by how far they got in the bracket,
 * with the point differential in the series they lost breaking ties.
 */
async function rateGroup(
  db: SupabaseClient,
  match: GroupRow,
  final: GroupState,
  results: GroupResults,
  cpuIds: Set<string> = new Set()
): Promise<void> {
  const fine = bracketPlaces(results);
  await settleGroup(
    db,
    match,
    final.seats.map((s, seat) => ({
      userId: s.userId,
      place: fine.place[seat],
      shownPlace: results.place[seat],
      // A seat the CPU was playing at the end can lose rating but never gain it.
      cpuControlled: cpuIds.has(s.userId) && !isCpuSeat(s.userId),
    })),
    { ratingKey: GROUP_RATING_KEYS.playoff, label: "Playoff Run", winnerName: final.seats[results.champion]?.name ?? "Someone" }
  );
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
      const mode = body.mode === "gauntlet" ? "gauntlet" : "playoff-run";
      const size = Number(body.size);
      // Gauntlet: one pool for every round, or (no category) a random pool each round.
      const category = mode === "gauntlet" && !body.category ? null : body.category;
      if (category !== null) {
        if (!isValidPoolId(category)) throw new HttpError(400, "Unknown game type.");
        if (!(await canUserPlayPool(db, userId, category))) throw new HttpError(403, "You haven't unlocked that pool yet.");
      }
      // A Playoff Run drafts everyone from one pool (5 players each); a Gauntlet's rounds are 1v1.
      const cap = mode === "gauntlet" ? GROUP_MAX : Math.min(GROUP_MAX, Math.floor(getPool(category!).length / ROSTER_SIZE));
      if (!Number.isInteger(size) || size < GROUP_MIN || size > cap) {
        throw new HttpError(400, mode === "gauntlet" ? `A Gauntlet takes ${GROUP_MIN} to ${GROUP_MAX} GMs.` : `This pool supports ${GROUP_MIN} to ${cap} GMs.`);
      }
      const gauntlet = mode === "gauntlet" ? { rounds: pickGauntletRounds(category), players: [], deadline: null } : null;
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
            code: makeJoinCode(), category: category ?? gauntlet!.rounds[0].category, size, visibility, pace, format,
            mode, ...(gauntlet ? { gauntlet } : {}),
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
      const created = await handle(db, userId, { op: "create", category: category ?? null, size, visibility: "public", format });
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
        notify(match.host_id, "group_invite", `${joinerName} joined your ${match.mode === "gauntlet" ? "Gauntlet" : "Playoff Run"}`, `${members.length + 1}/${match.size} GMs`, `/group/${match.id}`);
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
      const seatedIds = after.match.state?.seats.map((seat) => seat.userId) ?? after.match.gauntlet?.players.map((p) => p.userId);
      if (after.match.status !== "waiting" && seatedIds && !seatedIds.includes(userId)) {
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

    case "gauntlet_play":
      return gauntletPlay(db, userId, body.id);

    case "gauntlet_move":
      return gauntletMove(db, userId, body);

    case "gauntlet_close":
      await gauntletClose(db, body.id);
      return { ok: true };

    case "gauntlet_round":
      return gauntletRound(db, userId, body);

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
