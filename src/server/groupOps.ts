import "server-only";
import { requireRoomForWaitingGame } from "./openGames";
import { requireModeOpen } from "./modeUnlocks";
import { randomUUID } from "crypto";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { authedUser, bidAmountOf, displayName, HttpError } from "./apiServer";
import { notify } from "./notify";
import { declineGroupInvite, inviteToGroup } from "./groupInvites";
import { acceptInvite, invitesOf } from "@/domain/pvp/groupInvites";
import { allPoolIds, getPool, isValidPoolId, poolSize } from "@/domain/players/pools";
import { canUserPlayPool } from "./serverPoolCheck";
import {
  createGroupDraft,
  GROUP_MAX,
  GROUP_MIN,
  ROOM_MIN,
  ONLINE_GROUP_SIZE,
  ONLINE_LIST_HOURS,
  groupCurrentPlayer,
  groupOwing,
  groupToPlace,
  placeGroupPick,
  resolveGroupRound,
  startGroupRounds,
  validateGroupList,
  type GroupAction,
  type GroupLine,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import {
  ASYNC_MOVE_MS,
  FORFEIT_AFTER_MS,
  LIVE_BID_SECONDS,
  LIVE_LIST_MINUTES,
  makeJoinCode,
  missesToTakeover,
  type MatchFormat,
} from "@/domain/pvp/pvp";
import { DIFFICULTY_LABELS, generateCpuSealedList, isCpuSeatId } from "@/domain/cpu/cpu";
import { cpuGroupAction } from "@/domain/cpu/groupBrain";
import {
  DEFAULT_GAUNTLET_ROUND_HOURS,
  isGauntletRoundHours,
  ONLINE_GAUNTLET_ROUND_HOURS,
} from "@/domain/pvp/groupGauntlet";
import {
  gauntletClose,
  gauntletMove,
  gauntletPlay,
  gauntletRound,
  pickGauntletRounds,
  startGauntlet,
} from "./groupGauntletServer";
import {
  cpuDifficultyOf,
  cpuSeatUuid,
  DEFAULT_GROUP_CPU_TIER,
  isGroupCpuTier,
  type GroupCpuTier,
  groupModeOf,
  type GroupMode,
  isSealedGroupMode,
  groupFormatFor,
  type SealedGroupMode,
  groupSeedOf as seedOf,
  loadGroup as load,
  MAX_RETRIES,
  writeGroup as write,
  type GroupRow,
  type MemberRow,
} from "./groupServer";
import { withSeed } from "@/domain/rng";
import { createTagTeamDraft, TAG_ONLINE_SIZE, TAG_TEAM_COUNT, validTeams } from "@/domain/pvp/tagTeam";
import { rateGroup, resolve } from "./groupPlayoffServer";
import { playGroupFinish } from "@/domain/pvp/groupRoundRobin";
import { ROSTER_SIZE } from "@/domain/types";
import { botOf, isBot, onlineBots, type Bot } from "@/domain/pvp/bots";
import type { SupabaseClient } from "@supabase/supabase-js";

/** The longest custom per-round deadline a group may set: a week. */
const MAX_CUSTOM_DEADLINE_HOURS = 7 * 24;

/** "CPU 3 (Hall of Fame)". */
const cpuName = (num: number, tier: GroupCpuTier) => `CPU ${num} (${DIFFICULTY_LABELS[tier]})`;

// Group matches. Same model as /api/match: every write is checked and made
// here with the service role, and lists and bids are readable only by their
// owner. Sealed: the draft resolves once every list is in, or once the clock
// runs out (anyone missing passes on everyone). Round by round (async or
// live): each player resolves once every GM who owes a bid has bid, or once
// the clock runs out (anyone missing passes on that player).

export type GroupBody =
  | {
      op: "create";
      mode?: string;
      category: string | null;
      size: number;
      visibility?: string;
      format?: string;
      pace?: string;
      hostPlays?: boolean;
      customDeadlineHours?: number;
      hours?: number;
      /** Players to invite as it's made (each notified to accept or decline). */
      inviteeIds?: string[];
    }
  | { op: "online_lobby"; mode: string; join?: boolean }
  | { op: "join"; id: string; team?: number }
  | { op: "invite"; id: string; userIds: string[] }
  | { op: "decline_invite"; id: string }
  | { op: "leave"; id: string }
  | { op: "start"; id: string }
  | { op: "cancel"; id: string }
  | { op: "kick"; id: string; userId: string }
  | { op: "add_cpu"; id: string; difficulty?: GroupCpuTier; team?: number }
  | { op: "team"; id: string; team: number; userId?: string }
  | { op: "tag_vs_cpus"; category?: string | null; difficulty?: GroupCpuTier }
  | { op: "cut_vs_cpus"; category?: string | null }
  | { op: "sealed_vs_cpus"; category?: string | null; mode?: SealedGroupMode }
  | { op: "set_cpu_difficulty"; id: string; userId: string; difficulty: GroupCpuTier }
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
  const ok = await startDraft(db, match, members);
  // An Online lobby just filled: open the next one straight away.
  if (ok && match.visibility === "public" && match.size === ONLINE_GROUP_SIZE) {
    await openOnlineLobby(db, groupModeOf(match)).catch((e) =>
      console.warn("[group] couldn't open the next lobby:", e),
    );
  }
  return ok;
}

async function startDraft(db: SupabaseClient, match: GroupRow, members: MemberRow[]): Promise<boolean> {
  if (groupModeOf(match) === "gauntlet") return startGauntlet(db, match, members);
  const seed = await seedOf(db, match.id);
  const rounds = match.format !== "sealed";
  const tag = groupModeOf(match) === "tag-team";
  if (tag && !validTeams(members.map((m) => m.team ?? -1))) return false;
  const state = withSeed(seed, () => {
    const draft = tag
      ? createTagTeamDraft(
          match.category,
          getPool(match.category),
          members.map((m) => ({ userId: m.user_id, name: m.name, team: m.team as number })),
        )
      : createGroupDraft(
          match.category,
          getPool(match.category),
          members.map((m) => ({ userId: m.user_id, name: m.name })),
          groupModeOf(match) === "read-the-room" ? "median" : undefined,
        );
    return rounds ? startGroupRounds(draft) : draft;
  });
  if (rounds) {
    // Before the state goes out, so the page that loads it finds them.
    await lockCpuTeamBids(db, match.id, state);
    const ok = await write(db, match, {
      status: "active",
      state,
      size: members.length,
      round_deadline: roundClock(match),
    });
    // A table of only bots and CPUs (an Online lobby the bots filled) plays itself out.
    const auto = (seat: number) => {
      const m = members.find((x) => x.user_id === state.seats[seat].userId);
      return Boolean(m && (m.cpu || isBot(m.user_id)));
    };
    if (ok && groupOwing(state).length > 0 && groupOwing(state).every(auto) && members.some((m) => !m.cpu))
      await resolveRoundIfReady(db, match.id, state.history.length, false);
    return ok;
  }
  // Sealed: a day to get lists in (a week in Online lobbies; minutes, for the old live sealed groups).
  const ms =
    match.pace === "live"
      ? LIVE_LIST_MINUTES * 60_000
      : match.visibility === "public"
        ? ONLINE_LIST_HOURS * 3600_000
        : ASYNC_MOVE_MS;
  const ok = await write(db, match, {
    status: "active",
    state,
    size: members.length,
    list_deadline: new Date(Date.now() + ms).toISOString(),
  });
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
 * Round by round: resolves the current player once every GM who owes a bid
 * has one in (or, with `timeUp`, with whatever is in). Retries on a lost
 * version race; a no-op if someone else already resolved this round.
 */
async function resolveRoundIfReady(db: SupabaseClient, id: string, firstTurn: number, timeUp: boolean): Promise<void> {
  let turn = firstTurn;
  let late = timeUp;
  // Room for a whole draft of CPU and bot rounds, played one after another, plus lost races.
  for (let i = 0; i < MAX_RETRIES + 120; i++) {
    const { match, members } = await load(db, id);
    const state = match.state;
    if (match.status !== "active" || !state || state.done || state.history.length !== turn) return;
    const cpuIds = new Set(members.filter((m) => m.cpu).map((m) => m.user_id));
    // Online bots bid the moment a player comes up, at their own skill, rather than sit on each one for hours.
    const autoIds = new Set(members.filter((m) => m.cpu || isBot(m.user_id)).map((m) => m.user_id));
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
      else if (autoIds.has(s.userId) && player) {
        // The CPU bids for a GM who went quiet (src/domain/cpu/groupBrain): in Tag Team its share of the
        // team's bid, in Read the Room for the middle.
        actions[seat] = cpuGroupAction(state, seat, botOf(s.userId)?.skill ?? cpuDifficultyOf(s.userId));
      }
    }
    if (!late && groupOwing(state).some((seat) => !actions[seat])) return;
    const seed = await seedOf(db, id);
    const { next, results } = withSeed(seed, () => {
      const next = resolveGroupRound(state, actions);
      return { next, results: next.done ? playGroupFinish(groupModeOf(match), next) : null };
    });
    if (results) {
      if (await write(db, match, { status: "done", state: next, results, round_deadline: null })) {
        await rateGroup(db, match, next, results, cpuIds);
        return;
      }
      continue;
    }
    // Tag Team: the CPU teammates' bids on the next player go in before it goes out, so the page that loads it finds them.
    await lockCpuTeamBids(db, id, next);
    if (!(await write(db, match, { state: next, round_deadline: roundClock(match) }))) continue; // lost a race: retry
    // If only CPU-played seats owe the next player, play it straight away.
    const owingNext = groupOwing(next);
    if (owingNext.length === 0 || !owingNext.every((seat) => autoIds.has(next.seats[seat].userId))) return;
    turn = next.history.length;
    late = false;
  }
}

/**
 * Tag Team: the CPU GMs put their bids on the player up in as soon as he comes
 * up, so their teammates see what the team has in before they bid. (Only real
 * CPU seats: a person the CPU is covering for can still come back and bid.)
 */
async function lockCpuTeamBids(db: SupabaseClient, id: string, state: GroupState): Promise<void> {
  if (!state.teams || state.done || !groupCurrentPlayer(state)) return;
  const turn = state.history.length;
  const rows = groupOwing(state)
    .filter((seat) => isCpuSeatId(state.seats[seat].userId))
    .map((seat) => {
      const a = cpuGroupAction(state, seat, cpuDifficultyOf(state.seats[seat].userId));
      return { match_id: id, user_id: state.seats[seat].userId, turn, passed: a.passed, amount: a.amount };
    });
  if (!rows.length) return;
  const { error } = await db
    .from("group_round_bids")
    .upsert(rows, { onConflict: "match_id,user_id,turn", ignoreDuplicates: true });
  // Not fatal: a CPU without a row bids when the player resolves, as before.
  if (error) console.warn("[group] couldn't put the CPU teammates' bids in:", error.message);
}

/** Tag Team: the team a new GM takes, the one asked for if it's 0 or 1, else whichever has fewer. */
function teamToJoin(members: MemberRow[], asked: unknown): number {
  if (asked === 0 || asked === 1) return asked;
  const on = (t: number) => members.filter((m) => m.team === t).length;
  return on(1) < on(0) ? 1 : 0;
}

/** Online lobbies run themselves: no host starting, cancelling, kicking or adding CPUs. */
function hostRun(match: GroupRow) {
  if (match.visibility === "public")
    throw new HttpError(400, "Online lobbies start on their own once every seat fills.");
}

/** The open Online lobby for a mode: its id, how many are in, and whether you are. */
async function lobbyStatus(db: SupabaseClient, userId: string, id: string) {
  const { data: members } = await db.from("group_members").select("user_id").eq("match_id", id);
  const { data: row } = await db.from("group_matches").select("status, size").eq("id", id).maybeSingle();
  return {
    id,
    joined: (members ?? []).length,
    size: (row?.size as number | undefined) ?? ONLINE_GROUP_SIZE,
    member: (members ?? []).some((m) => m.user_id === userId),
    started: row?.status !== "waiting",
  };
}

/**
 * `trusted`: an internal call (Online's own lobbies), which picks a random
 * pool for the player rather than one they chose, so skips the unlock check.
 */
export async function handleGroup(
  db: SupabaseClient,
  userId: string,
  body: GroupBody,
  trusted = false,
  /** Set by cut_vs_cpus and sealed_vs_cpus: the game starts at once, so it never waits for players. */
  vsCpus = false,
): Promise<Record<string, unknown>> {
  switch (body.op) {
    case "online_lobby": {
      // The Cut, Sealed List and Read the Room have Online lobbies (Playoff Run is played against CPUs only now).
      if (body.mode !== "gauntlet" && body.mode !== "tag-team" && !isSealedGroupMode(body.mode))
        throw new HttpError(400, "Only The Cut, Sealed List, Read the Room and Tag Team have Online lobbies.");
      const mode: GroupMode = body.mode;
      const { data: open } = await db
        .from("group_matches")
        .select("id")
        .eq("status", "waiting")
        .eq("visibility", "public")
        .eq("mode", mode)
        .eq("size", mode === "tag-team" ? TAG_ONLINE_SIZE : ONLINE_GROUP_SIZE)
        .eq("format", groupFormatFor(mode, "rounds"))
        .order("created_at", { ascending: true })
        .limit(5);
      const ids = (open ?? []).map((r) => r.id as string);
      const { data: mine } = ids.length
        ? await db.from("group_members").select("match_id").eq("user_id", userId).in("match_id", ids)
        : { data: [] };
      const already = (mine ?? [])[0]?.match_id as string | undefined;
      if (already) return lobbyStatus(db, userId, already);
      if (!body.join) {
        return ids[0]
          ? lobbyStatus(db, userId, ids[0])
          : {
              id: null,
              joined: 0,
              size: mode === "tag-team" ? TAG_ONLINE_SIZE : ONLINE_GROUP_SIZE,
              member: false,
              started: false,
            };
      }
      for (const id of ids) {
        try {
          await handleGroup(db, userId, { op: "join", id });
          return lobbyStatus(db, userId, id);
        } catch {
          // Filled up a moment ago; try the next one.
        }
      }
      // None open: this player opens the next one. Only the host needs the mode open.
      if (!trusted) await requireModeOpen(db, userId, mode === "gauntlet" ? "group-gauntlet" : mode);
      const created = await openOnlineLobby(db, mode, userId);
      return lobbyStatus(db, userId, created);
    }

    case "create": {
      // Playoff Run is played against CPUs only now (its own page); Sealed List and Read the Room are the group drafts.
      if (body.mode !== "gauntlet" && body.mode !== "tag-team" && !isSealedGroupMode(body.mode))
        throw new HttpError(400, "Group games are The Cut, Sealed List, Read the Room and Tag Team.");
      const mode: GroupMode = body.mode;
      const size = Number(body.size);
      // Gauntlet: one pool for every round, or (no category) a random pool each round.
      const category = mode === "gauntlet" && !body.category ? null : body.category;
      if (category !== null) {
        if (!isValidPoolId(category)) throw new HttpError(400, "Unknown game type.");
        if (!trusted && !(await canUserPlayPool(db, userId, category)))
          throw new HttpError(403, "You haven't unlocked that pool yet.");
      }
      // A Playoff Run drafts everyone from one pool (5 players each); a Gauntlet's rounds are 1v1.
      // Tag Team draws one pool for two teams, whatever their size.
      const cap =
        mode === "gauntlet" || mode === "tag-team"
          ? GROUP_MAX
          : Math.min(GROUP_MAX, Math.floor(poolSize(category!) / ROSTER_SIZE));
      const least = mode === "read-the-room" ? ROOM_MIN : GROUP_MIN;
      if (!Number.isInteger(size) || size < least || size > cap) {
        throw new HttpError(
          400,
          mode === "gauntlet"
            ? `The Cut takes ${GROUP_MIN} to ${GROUP_MAX} GMs.`
            : `This pool supports ${least} to ${cap} GMs.`,
        );
      }
      const hours = body.customDeadlineHours;
      if (
        hours !== undefined &&
        hours !== null &&
        (typeof hours !== "number" || !Number.isFinite(hours) || hours < 1 || hours > MAX_CUSTOM_DEADLINE_HOURS)
      ) {
        throw new HttpError(400, `The deadline must be 1 to ${MAX_CUSTOM_DEADLINE_HOURS} hours.`);
      }
      // A Gauntlet's `hours` is how long each elimination round stays open.
      const roundHours = isGauntletRoundHours(body.hours) ? body.hours : DEFAULT_GAUNTLET_ROUND_HOURS;
      const gauntlet =
        mode === "gauntlet"
          ? {
              rounds: pickGauntletRounds(category),
              players: [],
              deadline: null,
              elimination: { round: 1, roundHours, randomPools: !category, field: 0, results: [] },
            }
          : null;
      const name = await displayName(db, userId);
      const visibility = body.visibility === "public" ? "public" : "private";
      // Sealed List is only ever sealed lists; Read the Room and Tag Team are a player at a time.
      const format = groupFormatFor(mode, formatOf(body));
      const pace = format === "live" ? "live" : "async";
      const hostPlays = body.hostPlays !== false; // default true
      // Checked once the request itself is known to be good.
      if (!trusted) await requireModeOpen(db, userId, mode === "gauntlet" ? "group-gauntlet" : mode);
      if (!vsCpus) await requireRoomForWaitingGame(db, userId);
      const customDeadline = hours ? new Date(Date.now() + hours * 3600_000).toISOString() : null;
      for (let attempt = 0; attempt < 4; attempt++) {
        const { data, error } = await db
          .from("group_matches")
          .insert({
            code: makeJoinCode(),
            category: category ?? gauntlet!.rounds[0].category,
            size,
            visibility,
            pace,
            format,
            mode,
            ...(gauntlet ? { gauntlet } : {}),
            host_id: userId,
            host_name: name,
            host_plays: hostPlays,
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
          const member = await db
            .from("group_members")
            .insert({ match_id: data.id, user_id: userId, name, ...(mode === "tag-team" ? { team: 0 } : {}) });
          if (member.error) {
            await db.from("group_matches").delete().eq("id", data.id);
            throw new HttpError(500, member.error.message);
          }
        }
        // Invites go out once the game exists; one that fails leaves the game, with its link, to share.
        const invited = body.inviteeIds?.length ? await inviteToGroup(db, data.id, userId, body.inviteeIds) : null;
        return { id: data.id, code: data.code, hostPlays, invited: invited?.invited ?? [] };
      }
      throw new HttpError(500, "Couldn't create the match. Try again.");
    }

    case "invite":
      return inviteToGroup(db, body.id, userId, body.userIds);

    case "decline_invite":
      return declineGroupInvite(db, body.id, userId);

    case "join": {
      const { match, members } = await load(db, body.id);
      if (members.some((m) => m.user_id === userId)) return { id: match.id };
      if (match.status !== "waiting") throw new HttpError(400, "This draft has already started.");
      if (members.length >= match.size) throw new HttpError(400, "This match is full.");
      const joinerName = await displayName(db, userId);
      const team = groupModeOf(match) === "tag-team" ? teamToJoin(members, body.team) : undefined;
      const ins = await db
        .from("group_members")
        .insert({ match_id: match.id, user_id: userId, name: joinerName, ...(team !== undefined ? { team } : {}) });
      if (ins.error && ins.error.code !== "23505") throw new HttpError(500, ins.error.message);
      // Notify the host that someone joined their group
      if (match.host_id && match.host_id !== userId) {
        notify(
          match.host_id,
          "group_invite",
          `${joinerName} joined your ${match.mode === "gauntlet" ? "game of The Cut" : match.mode === "sealed-list" ? "Sealed List" : match.mode === "read-the-room" ? "Read the Room" : match.mode === "tag-team" ? "Tag Team" : "Playoff Run"}`,
          `${members.length + 1}/${match.size} GMs`,
          `/group/${match.id}`,
        );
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
        // Taking a seat answers an invite: off the waiting list.
        const invited = invitesOf(fresh.match.invited);
        const ok =
          fresh.members.length === fresh.match.size && fresh.match.host_plays
            ? await start(db, fresh.match, fresh.members)
            : await write(
                db,
                fresh.match,
                invited.some((x) => x.id === userId) ? { invited: acceptInvite(invited, userId) } : {},
              );
        if (ok) break;
      }
      // The host may have started the draft between our join and now.
      const after = await load(db, body.id);
      const seatedIds =
        after.match.state?.seats.map((seat) => seat.userId) ?? after.match.gauntlet?.players.map((p) => p.userId);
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
      hostRun(match);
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
      hostRun(match);
      if (match.status !== "waiting") throw new HttpError(400, "This draft has already started.");
      if (members.length < GROUP_MIN) throw new HttpError(400, `You need at least ${GROUP_MIN} GMs to start.`);
      if (groupModeOf(match) === "tag-team" && !validTeams(members.map((m) => m.team ?? -1)))
        throw new HttpError(400, "Each team needs at least one GM.");
      if (!(await start(db, match, members))) throw new HttpError(409, "Someone just joined. Try again.");
      return { ok: true };
    }

    case "cancel": {
      const { match } = await load(db, body.id);
      if (match.host_id !== userId || match.status !== "waiting")
        throw new HttpError(400, "Only the host can cancel, before the draft starts.");
      hostRun(match);
      if (!(await write(db, match, { status: "cancelled" }))) {
        throw new HttpError(409, "The group just changed. Try again.");
      }
      return { ok: true };
    }

    case "add_cpu": {
      const { match, members } = await load(db, body.id);
      if (match.host_id !== userId) throw new HttpError(403, "Only the host can add CPUs.");
      hostRun(match);
      if (match.status !== "waiting") throw new HttpError(400, "Draft has already started.");
      if (members.length >= match.size) throw new HttpError(400, "This match is full.");
      const tier = body.difficulty === undefined ? DEFAULT_GROUP_CPU_TIER : body.difficulty;
      if (!isGroupCpuTier(tier)) throw new HttpError(400, "Unknown CPU level.");
      // Numbered past the highest CPU here, so a kicked seat's number isn't reused.
      const num = Math.max(0, ...members.map((m) => Number(m.cpu ? (m.name.match(/^CPU (\d+)/)?.[1] ?? 0) : 0))) + 1;
      const cpuId = `cpu-${tier}-${randomUUID()}`;
      const team = groupModeOf(match) === "tag-team" ? teamToJoin(members, body.team) : undefined;
      await db.from("group_members").insert({
        match_id: match.id,
        user_id: cpuId,
        name: cpuName(num, tier),
        cpu: true,
        ...(team !== undefined ? { team } : {}),
      });
      await write(db, match, {});
      return { ok: true };
    }

    // Tag Team: before the draft, a GM moves to the other team (the host can move a CPU seat).
    case "team": {
      const { match, members } = await load(db, body.id);
      if (groupModeOf(match) !== "tag-team") throw new HttpError(400, "Only Tag Team has teams.");
      if (match.status !== "waiting") throw new HttpError(400, "Teams are set once the draft starts.");
      if (body.team !== 0 && body.team !== 1) throw new HttpError(400, "Pick team 1 or team 2.");
      const who = body.userId ?? userId;
      const member = members.find((m) => m.user_id === who);
      if (!member) throw new HttpError(404, "That player isn't in this match.");
      if (who !== userId && !(match.host_id === userId && member.cpu))
        throw new HttpError(403, "You can only move yourself (or, as host, a CPU).");
      await db.from("group_members").update({ team: body.team }).eq("match_id", match.id).eq("user_id", who);
      await write(db, match, {});
      return { ok: true };
    }

    // Tag Team against the CPU: you and a CPU partner against two CPU GMs, each at a random level (or all at
    // the one asked for).
    case "tag_vs_cpus": {
      if (!trusted) await requireModeOpen(db, userId, "tag-team");
      // No level asked for: each CPU gets its own, at random.
      const tier = body.difficulty;
      if (tier !== undefined && !isGroupCpuTier(tier)) throw new HttpError(400, "Unknown CPU level.");
      const levelFor = () => tier ?? CPU_TIER_IDS[Math.floor(Math.random() * CPU_TIER_IDS.length)];
      const pools = allPoolIds().filter((id) => poolSize(id) >= TAG_TEAM_COUNT * ROSTER_SIZE);
      const picked = body.category ?? null;
      const created = await handleGroup(
        db,
        userId,
        {
          op: "create",
          mode: "tag-team",
          category: picked ?? pools[Math.floor(Math.random() * pools.length)],
          size: 4,
          visibility: "private",
          format: "rounds",
          hostPlays: true,
        },
        trusted || picked === null,
        true,
      );
      const id = created.id as string;
      for (const team of [0, 1, 1]) await handleGroup(db, userId, { op: "add_cpu", id, difficulty: levelFor(), team });
      await handleGroup(db, userId, { op: "start", id });
      return { id };
    }

    case "set_cpu_difficulty": {
      const { match, members } = await load(db, body.id);
      if (match.host_id !== userId) throw new HttpError(403, "Only the host can change CPU difficulty.");
      hostRun(match);
      if (match.status !== "waiting") throw new HttpError(400, "Draft has already started.");
      const cpu = members.find((m) => m.user_id === body.userId && m.cpu);
      if (!cpu) throw new HttpError(404, "CPU not found.");
      const tier = body.difficulty;
      if (!isGroupCpuTier(tier)) throw new HttpError(400, "Unknown CPU level.");
      // Keep the CPU's number (e.g. "CPU 3 (Starter)" → 3) and its UUID; the tier is in both its name and id.
      const num = Number(cpu.name.match(/^CPU (\d+)/)?.[1] ?? 1);
      const newId = `cpu-${tier}-${cpuSeatUuid(body.userId)}`;
      await db
        .from("group_members")
        .update({ user_id: newId, name: cpuName(num, tier) })
        .eq("match_id", match.id)
        .eq("user_id", body.userId);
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
      const ups = await db
        .from("group_lists")
        .upsert({ match_id: match.id, user_id: userId, list }, { onConflict: "match_id,user_id" });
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
        if (Date.now() < new Date(match.list_deadline).getTime())
          throw new HttpError(400, "The clock hasn't run out yet.");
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
        throw new HttpError(
          400,
          state.seats[seat].budget <= 0 ? "You're out of budget, so you bid $0 automatically." : "Your roster is full.",
        );
      }
      if (me.bid_turn === turn) throw new HttpError(409, "You've already bid on this player.");
      const toPlace = groupToPlace(state, seat);
      if (toPlace) throw new HttpError(400, `Put ${toPlace.player.name} in a roster slot first.`);
      const budget = state.seats[seat].budget;
      const amount = body.passed ? 0 : bidAmountOf(body.amount);
      if (!body.passed && (!Number.isInteger(amount) || amount < 0 || amount > budget)) {
        throw new HttpError(400, `Bid must be a whole number from $0 to $${budget}.`);
      }
      const ins = await db
        .from("group_round_bids")
        .insert({ match_id: match.id, user_id: userId, turn, passed: Boolean(body.passed), amount });
      if (ins.error?.code === "23505") throw new HttpError(409, "You've already bid on this player.");
      if (ins.error) throw new HttpError(500, ins.error.message);
      // Bidding puts a GM back in charge of their seat and clears their misses.
      await db
        .from("group_members")
        .update({ bid_turn: turn, misses: 0, cpu: false })
        .eq("match_id", match.id)
        .eq("user_id", userId);
      await resolveRoundIfReady(db, match.id, turn, false);
      return { ok: true };
    }

    case "place": {
      // Round by round: slot a player you won. Nobody else waits on this.
      // A missing slot (null, "") must not become slot 0 through Number().
      if (typeof body.slot !== "number" || !Number.isInteger(body.slot)) {
        throw new HttpError(400, "That slot isn't an option.");
      }
      const slot = body.slot;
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
          next = placeGroupPick(state, seat, slot);
        } catch (err) {
          throw new HttpError(400, (err as Error).message);
        }
        if (await write(db, match, { state: next })) {
          await db
            .from("group_members")
            .update({ misses: 0, cpu: false })
            .eq("match_id", match.id)
            .eq("user_id", userId);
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
        if (groupOwing(state).includes(seat) && me.bid_turn !== turn)
          throw new HttpError(403, "Make your own bid first.");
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

    // The Cut against CPUs: you plus one CPU GM at each level, Rookie to
    // Legend, started right away. The CPUs play each round as it opens, so a
    // round closes as soon as you've played it.
    case "cut_vs_cpus": {
      const created = await handleGroup(
        db,
        userId,
        {
          op: "create",
          mode: "gauntlet",
          category: body.category ?? null,
          size: CPU_TIER_IDS.length + 1,
          visibility: "private",
          format: "rounds",
          hostPlays: true,
        },
        trusted,
        true,
      );
      const id = created.id as string;
      for (const tier of CPU_TIER_IDS) await handleGroup(db, userId, { op: "add_cpu", id, difficulty: tier });
      await handleGroup(db, userId, { op: "start", id });
      return { id };
    }

    // Sealed List (or Read the Room) against CPUs: you plus one CPU GM at each
    // level, Rookie to Legend. Sealed List: the CPUs' lists go in at the start,
    // so it plays out as soon as yours is in. Read the Room: one player at a
    // time, each settled as soon as you've bid.
    case "sealed_vs_cpus": {
      const size = CPU_TIER_IDS.length + 1;
      if (body.mode !== undefined && !isSealedGroupMode(body.mode)) throw new HttpError(400, "Unknown group mode.");
      const sealedMode: SealedGroupMode = body.mode ?? "sealed-list";
      if (!trusted) await requireModeOpen(db, userId, sealedMode);
      // A pool the player picked has to be one they've unlocked; one picked here (big enough for 8) doesn't.
      const pools = allPoolIds().filter((id) => poolSize(id) >= size * ROSTER_SIZE);
      const picked = body.category ?? null;
      const created = await handleGroup(
        db,
        userId,
        {
          op: "create",
          mode: sealedMode,
          category: picked ?? pools[Math.floor(Math.random() * pools.length)],
          size,
          visibility: "private",
          format: groupFormatFor(sealedMode, "rounds"),
          hostPlays: true,
        },
        trusted || picked === null,
        true,
      );
      const id = created.id as string;
      for (const tier of CPU_TIER_IDS) await handleGroup(db, userId, { op: "add_cpu", id, difficulty: tier });
      await handleGroup(db, userId, { op: "start", id });
      return { id };
    }

    default:
      throw new HttpError(400, "Unknown action.");
  }
}

/** Authenticate as a real user (JWT) or a guest (X-Guest-Id + X-Guest-Token headers). */
export async function authedUserOrGuest(db: SupabaseClient, request: Request): Promise<string> {
  // Try guest auth first (cheaper — no Supabase auth call)
  const guestId = request.headers.get("x-guest-id");
  const guestToken = request.headers.get("x-guest-token");
  if (guestId && guestToken && guestId.startsWith("guest-")) {
    const { data } = await db
      .from("guest_tokens")
      .select("guest_id")
      .eq("guest_id", guestId)
      .eq("token", guestToken)
      .maybeSingle();
    if (data) return guestId;
    throw new HttpError(401, "Invalid guest session.");
  }
  // Fall back to real user auth
  const user = await authedUser(db, request);
  return user.id;
}

// ── Online lobbies and the bots (src/domain/pvp/bots, src/server/botTick) ────────────

/** Opens a new Online lobby for a mode, with `hostId` (default: one of the online bots) in the first seat. */
export async function openOnlineLobby(db: SupabaseClient, mode: GroupMode, hostId?: string): Promise<string> {
  const host = hostId ?? onlineBots()[Math.floor(Math.random() * 2)].id;
  const pools = allPoolIds().filter((id) => poolSize(id) >= ONLINE_GROUP_SIZE * ROSTER_SIZE);
  const created = await handleGroup(
    db,
    host,
    {
      op: "create",
      mode,
      category: mode === "gauntlet" ? null : pools[Math.floor(Math.random() * pools.length)],
      size: mode === "tag-team" ? TAG_ONLINE_SIZE : ONLINE_GROUP_SIZE,
      visibility: "public",
      format: groupFormatFor(mode, "rounds"),
      hostPlays: true,
      hours: ONLINE_GAUNTLET_ROUND_HOURS,
    },
    true,
  );
  return created.id as string;
}

/** The open Online lobbies (one per mode, normally), with who's in each. */
export async function openOnlineLobbies(db: SupabaseClient) {
  // One request: each lobby with its members embedded (group_members.match_id references group_matches), not one more
  // request per lobby; every request is a line in the database's logs, which the free plan caps.
  const { data } = await db
    .from("group_matches")
    .select("id, mode, created_at, group_members(user_id)")
    .eq("status", "waiting")
    .eq("visibility", "public")
    .in("size", [ONLINE_GROUP_SIZE, TAG_ONLINE_SIZE])
    .order("created_at", { ascending: true });
  return (data ?? []).map((row) => ({
    id: row.id as string,
    mode: groupModeOf(row as Pick<GroupRow, "mode">),
    createdAt: row.created_at as string,
    memberIds: ((row.group_members ?? []) as { user_id: string }[]).map((m) => m.user_id),
  }));
}

/** A bot submits its sealed list in an Online Playoff Run, drafted at its own skill. */
export async function botSubmitList(db: SupabaseClient, matchId: string, bot: Bot): Promise<void> {
  const { match } = await load(db, matchId);
  if (match.status !== "active" || !match.state || match.format !== "sealed") return;
  const seatIndex = match.state.seats.findIndex((s) => s.userId === bot.id);
  if (seatIndex < 0) return;
  const seed = await seedOf(db, match.id);
  const list = withSeed(`${seed}:${bot.id}`, () => generateCpuSealedList(match.state!, seatIndex, bot.skill));
  await handleGroup(db, bot.id, { op: "list", id: match.id, bids: list });
}
