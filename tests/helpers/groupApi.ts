/**
 * Starting states and ending-state readers for POST /api/group tests against
 * the local Supabase stack (tests/api/group/). Every builder makes its own
 * group, with its own players and seed, so tests never share rows.
 *
 * Groups are stored the way the server stores them (src/server/groupOps.ts):
 * a `group_matches` row, its seed in `group_secrets`, a `group_members` row
 * per seat in join order, and for a started draft the state the server would
 * have drawn from that seed.
 */
import { createHash, randomUUID } from "node:crypto";
import type { DraftState } from "@/domain/draft/draft";
import { createGroupDraft, ONLINE_GROUP_SIZE, startGroupRounds, type GroupState } from "@/domain/pvp/groupDraft";
import {
  eliminationTier,
  GAUNTLET_ROUNDS,
  gauntletRoundDraft,
  tierOf,
  type GauntletEntry,
  type GauntletRoundLog,
  type GauntletRoundSpec,
  type GauntletState,
} from "@/domain/pvp/groupGauntlet";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { DEFAULT_POOL, type CategoryId } from "@/domain/types";
import { newSignedInPlayer, post, useLocalStack, type TestPlayer } from "./localSupabase";

/** A seat holder: a signed-in player, a guest ("guest-…") or a CPU ("cpu-<tier>-<uuid>"). */
export type Seat = { id: string; name: string; cpu?: boolean };

export interface TestGroup {
  id: string;
  host: TestPlayer;
  seed: string;
}

export interface GroupOptions {
  /** Seats in join order; the host's seat comes first unless `hostPlays` is false. */
  others?: Seat[];
  hostPlays?: boolean;
  size?: number;
  status?: "waiting" | "active" | "done" | "cancelled";
  format?: "sealed" | "rounds" | "live";
  visibility?: "private" | "public";
  category?: CategoryId;
  /** Default "playoff-run": a group made before Playoff Run became CPU-only (those still play out). */
  mode?: "playoff-run" | "sealed-list" | "gauntlet";
}

function check<T extends { error: { message: string } | null }>(res: T, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res;
}

/** A six-letter join code unique enough for one test run (the column is unique). */
const joinCode = () => randomUUID().replaceAll("-", "").slice(0, 6).toUpperCase();

/** A CPU seat as add_cpu makes one. */
export const cpuSeat = (num = 1, tier = "starter"): Seat => ({
  id: `cpu-${tier}-${randomUUID()}`,
  name: `CPU ${num}`,
  cpu: true,
});

/** The draft the server would draw for these seats from this seed (startDraft in groupOps). */
export function draftFor(seed: string, seats: Seat[], format: "sealed" | "rounds" | "live", category = DEFAULT_POOL) {
  return withSeed(seed, () => {
    const draft = createGroupDraft(
      category,
      getPool(category),
      seats.map((s) => ({ userId: s.id, name: s.name })),
    );
    return format === "sealed" ? draft : startGroupRounds(draft);
  });
}

/**
 * Starting state: a group hosted by a new signed-in player. Waiting groups
 * have no draft yet; active ones get the draft for their seats and seed.
 */
export async function groupWith(
  options: GroupOptions = {},
): Promise<TestGroup & { seats: Seat[]; state: GroupState | null }> {
  const { admin } = useLocalStack();
  const host = await newSignedInPlayer("Host GM");
  const hostPlays = options.hostPlays ?? true;
  const seats = [...(hostPlays ? [{ id: host.id, name: "Host GM" }] : []), ...(options.others ?? [])];
  const status = options.status ?? "waiting";
  const format = options.format ?? "sealed";
  const category = options.category ?? DEFAULT_POOL;
  const seed = randomUUID();
  const state = status === "waiting" ? null : draftFor(seed, seats, format, category);
  const { data } = check(
    await admin
      .from("group_matches")
      .insert({
        code: joinCode(),
        category,
        size: options.size ?? Math.max(2, seats.length),
        visibility: options.visibility ?? "private",
        pace: format === "live" ? "live" : "async",
        format,
        mode: options.mode ?? "playoff-run",
        status,
        host_id: host.id,
        host_name: "Host GM",
        host_plays: hostPlays,
        state,
      })
      .select("id")
      .single(),
    "group_matches",
  );
  const id = (data as { id: string }).id;
  check(await admin.from("group_secrets").insert({ match_id: id, seed }), "group_secrets");
  // One at a time, so joined_at keeps the seat order.
  for (const seat of seats) {
    check(
      await admin.from("group_members").insert({ match_id: id, user_id: seat.id, name: seat.name, cpu: !!seat.cpu }),
      "group_members",
    );
  }
  return { id, host, seed, seats, state };
}

/**
 * Starting state: a waiting group's draft already started with these seats
 * (for groups that guests joined through the guest route first).
 */
export async function startedWith(group: TestGroup, seats: Seat[], format: "sealed" | "rounds" | "live") {
  const { admin } = useLocalStack();
  const state = draftFor(group.seed, seats, format);
  check(
    await admin
      .from("group_matches")
      .update({ status: "active", format, state, size: seats.length })
      .eq("id", group.id),
    "group_matches",
  );
  return state;
}

/** A new signed-in player as a seat. */
export async function playerSeat(name = "Guest GM"): Promise<Seat & { player: TestPlayer }> {
  const player = await newSignedInPlayer(name);
  return { id: player.id, name, player };
}

export interface TestGuest {
  guestId: string;
  guestToken: string;
}

/** Starting state: a guest who joined `groupId` through POST /api/group/guest, as the app does it. */
export async function guestJoins(groupId: string, name = "Visitor"): Promise<TestGuest> {
  const { POST } = await import("@/app/api/group/guest/route");
  const res = await POST(post("/api/group/guest", { matchId: groupId, guestName: name }));
  const json = (await res.json()) as TestGuest & { error?: string };
  if (res.status !== 200) throw new Error(`guest join: ${res.status} ${json.error}`);
  return json;
}

/** A POST to /api/group as a guest: no sign-in, the guest id and token in headers. */
export function guestPost(body: unknown, guest: TestGuest): Request {
  return new Request("http://localhost/api/group", {
    method: "POST",
    headers: { "content-type": "application/json", "x-guest-id": guest.guestId, "x-guest-token": guest.guestToken },
    body: JSON.stringify(body),
  });
}

// ── Ending state ──────────────────────────────────────────────────────────────

export async function groupRow(id: string) {
  const { admin } = useLocalStack();
  const { data } = check(await admin.from("group_matches").select("*").eq("id", id).single(), "group_matches");
  return data as Record<string, unknown> & { status: string; version: number; state: GroupState | null };
}

export async function membersOf(id: string) {
  const { admin } = useLocalStack();
  const { data } = check(
    await admin
      .from("group_members")
      .select("user_id, name, submitted, bid_turn, misses, cpu, team")
      .eq("match_id", id)
      .order("joined_at", { ascending: true }),
    "group_members",
  );
  return data as {
    user_id: string;
    name: string;
    submitted: boolean;
    bid_turn: number | null;
    misses: number;
    cpu: boolean;
    /** Tag Team: the member's team (0 or 1). */
    team: number | null;
  }[];
}

export async function listsOf(id: string) {
  const { admin } = useLocalStack();
  const { data } = check(await admin.from("group_lists").select("user_id, list").eq("match_id", id), "group_lists");
  return data as { user_id: string; list: unknown }[];
}

export async function roundBidsOf(id: string) {
  const { admin } = useLocalStack();
  const { data } = check(
    await admin.from("group_round_bids").select("user_id, turn, passed, amount").eq("match_id", id).order("user_id"),
    "group_round_bids",
  );
  return data as { user_id: string; turn: number; passed: boolean; amount: number }[];
}

/** Starting state: `n` groups hosted by `hostId` in `status` (to fill up the open-games limit). */
export async function manyGroups(hostId: string, n: number, status: "waiting" | "active" | "done" | "cancelled") {
  const { admin } = useLocalStack();
  const rows = Array.from({ length: n }, () => ({
    code: joinCode(),
    category: DEFAULT_POOL,
    size: 4,
    visibility: "private",
    pace: "async",
    format: "sealed",
    mode: "sealed-list",
    status,
    host_id: hostId,
    host_name: "Host GM",
  }));
  check(await admin.from("group_matches").insert(rows).select("id"), "group_matches");
}

/** The groups a player hosts (to check a refused create stored nothing). */
export async function groupsHostedBy(hostId: string) {
  const { admin } = useLocalStack();
  const { data } = check(await admin.from("group_matches").select("id").eq("host_id", hostId), "group_matches");
  return data as { id: string }[];
}

// ── Races ─────────────────────────────────────────────────────────────────────

/**
 * Runs `action`; the first time it sends `method` to the data API's `table`
 * for this group (e.g. "PATCH group_matches?id=eq.<groupId>", or a POST
 * whose row has that match_id), `compete` runs
 * first, for real, before that request goes out: someone else wrote first.
 * Wraps the current `fetch` (so the local-only guard stays) and restores it
 * afterwards; run race tests one at a time, not alongside concurrent tests.
 * Throws if the request never went out, so a race that didn't happen can't pass.
 */
/** The request names the group: in its filter (`?id=eq.…`) or in the row it writes. */
const forGroup = (url: URL, init: RequestInit | undefined, groupId: string) =>
  url.search.includes(groupId) || (typeof init?.body === "string" && init.body.includes(groupId));

export async function withCompetingWrite<T>(
  request: { method: string; table: string; groupId: string },
  compete: () => Promise<void>,
  action: () => Promise<T>,
): Promise<T> {
  const { method, table, groupId } = request;
  const current = globalThis.fetch;
  let fired = false;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const m = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    if (!fired && m === method && url.pathname === `/rest/v1/${table}` && forGroup(url, init, groupId)) {
      fired = true; // before compete(): its own write goes through this fetch too
      await compete();
    }
    return current(input, init);
  }) as typeof fetch;
  try {
    const result = await action();
    if (!fired) throw new Error(`the action never sent ${method} ${table}, so nothing raced it`);
    return result;
  } finally {
    globalThis.fetch = current;
  }
}

// ── The Cut (Gauntlet groups) ─────────────────────────────────────────────────

/** The seed of one Cut round: the same for every GM (roundSeed in src/server/groupGauntletServer). */
export const cutRoundSeed = (groupSeed: string, round: number) =>
  createHash("sha256").update(`${groupSeed}:gauntlet:${round}`).digest("hex");

/** A GM's entry in a Cut that has just started: still in, nothing played. */
export const cutEntry = (seat: Seat): GauntletEntry => ({
  userId: seat.id,
  name: seat.name,
  cpu: !!seat.cpu,
  status: "playing",
  inRound: null,
  log: [],
});

/** The log line of an elimination round played with this team score and money left. */
export const cutLog = (round: number, score: number, moneyLeft = 0): GauntletRoundLog => ({
  round,
  won: true,
  userWins: 0,
  cpuWins: 0,
  gap: 0,
  score,
  moneyLeft,
});

export interface CutOptions {
  /** Seats after the host's, in join order. */
  others?: Seat[];
  /** When the open round closes (default: a day from now). */
  deadline?: string;
  status?: "waiting" | "active" | "done" | "cancelled";
  /** Legacy (no elimination): every GM climbs the seven rounds on their own. */
  legacy?: boolean;
}

/**
 * Starting state: a game of The Cut hosted (and played) by a new signed-in
 * player, started as startGauntlet leaves it: round 1 open in DEFAULT_POOL,
 * nobody has played it.
 */
export async function cutWith(options: CutOptions = {}) {
  const { admin } = useLocalStack();
  const host = await newSignedInPlayer("Host GM");
  const seats: Seat[] = [{ id: host.id, name: "Host GM" }, ...(options.others ?? [])];
  const field = seats.length;
  const deadline = options.deadline ?? new Date(Date.now() + 24 * 3600_000).toISOString();
  const rounds = Array.from({ length: GAUNTLET_ROUNDS }, (_, i) => ({
    category: DEFAULT_POOL as string,
    difficulty: tierOf(i + 1).difficulty,
  }));
  if (!options.legacy) rounds[0] = { ...rounds[0], difficulty: eliminationTier(field, field).difficulty };
  const gauntlet: GauntletState = {
    rounds,
    players: seats.map(cutEntry),
    deadline,
    ...(options.legacy
      ? { hours: 48 }
      : { elimination: { round: 1, roundHours: 24, randomPools: false, field, results: [] } }),
  };
  const seed = randomUUID();
  const { data } = check(
    await admin
      .from("group_matches")
      .insert({
        code: joinCode(),
        category: DEFAULT_POOL,
        size: field,
        visibility: "private",
        pace: "async",
        format: "rounds",
        mode: "gauntlet",
        status: options.status ?? "active",
        host_id: host.id,
        host_name: "Host GM",
        host_plays: true,
        gauntlet,
        round_deadline: deadline,
      })
      .select("id")
      .single(),
    "group_matches",
  );
  const id = (data as { id: string }).id;
  check(await admin.from("group_secrets").insert({ match_id: id, seed }), "group_secrets");
  for (const seat of seats) {
    check(
      await admin.from("group_members").insert({ match_id: id, user_id: seat.id, name: seat.name, cpu: !!seat.cpu }),
      "group_members",
    );
  }
  return { id, host, seed, seats, gauntlet };
}

/** The opening draft of a Cut round, as the server deals it from the group's seed. */
export const cutRoundDraft = (groupSeed: string, round: number, spec: GauntletRoundSpec) =>
  withSeed(cutRoundSeed(groupSeed, round), () => gauntletRoundDraft(spec));

/** Starting state: the stored Cut state replaced by `gauntlet`. */
export async function storeCut(id: string, gauntlet: GauntletState) {
  const { admin } = useLocalStack();
  check(await admin.from("group_matches").update({ gauntlet }).eq("id", id), "group_matches");
}

/** Starting state: `userId` has this round's draft open at `version`, as gauntlet_play leaves it. */
export async function openCutRun(id: string, userId: string, round: number, draft: DraftState | null, version = 1) {
  const { admin } = useLocalStack();
  check(
    await admin.from("group_gauntlet_runs").insert({ match_id: id, user_id: userId, round, draft, version }),
    "group_gauntlet_runs",
  );
}

export async function cutRunOf(id: string, userId: string) {
  const { admin } = useLocalStack();
  const { data } = check(
    await admin
      .from("group_gauntlet_runs")
      .select("round, draft, version")
      .eq("match_id", id)
      .eq("user_id", userId)
      .maybeSingle(),
    "group_gauntlet_runs",
  );
  return data as { round: number; draft: DraftState | null; version: number } | null;
}

export async function cutRoundsOf(id: string) {
  const { admin } = useLocalStack();
  const { data } = check(
    await admin
      .from("group_gauntlet_rounds")
      .select("user_id, round, draft, series")
      .eq("match_id", id)
      .order("user_id")
      .order("round"),
    "group_gauntlet_rounds",
  );
  return data as { user_id: string; round: number; draft: DraftState; series: Record<string, unknown> }[];
}

/** The member rows' finishing places, by user id (null until the group settles). */
export async function placesOf(id: string) {
  const { admin } = useLocalStack();
  const { data } = check(
    await admin.from("group_members").select("user_id, place").eq("match_id", id),
    "group_members",
  );
  return Object.fromEntries((data as { user_id: string; place: number | null }[]).map((m) => [m.user_id, m.place]));
}

// ── Online lobbies ────────────────────────────────────────────────────────────

/**
 * Starting state: an open Online lobby (public, ONLINE_GROUP_SIZE seats,
 * waiting) for `mode`, made at `createdAt`, hosted by `hostId` (a profile)
 * with `cpus` CPU seats after the host's. One write per table, so a full
 * lobby is quick to make.
 */
export async function onlineLobbyWith(options: {
  mode: "playoff-run" | "gauntlet";
  hostId: string;
  cpus: number;
  createdAt: string;
}): Promise<{ id: string; seats: Seat[] }> {
  const { admin } = useLocalStack();
  const { data } = check(
    await admin
      .from("group_matches")
      .insert({
        code: joinCode(),
        category: DEFAULT_POOL,
        size: ONLINE_GROUP_SIZE,
        visibility: "public",
        pace: "async",
        format: options.mode === "gauntlet" ? "rounds" : "sealed",
        mode: options.mode,
        status: "waiting",
        host_id: options.hostId,
        host_name: "Lobby Host",
        host_plays: true,
        created_at: options.createdAt,
      })
      .select("id")
      .single(),
    "group_matches",
  );
  const id = (data as { id: string }).id;
  check(await admin.from("group_secrets").insert({ match_id: id, seed: randomUUID() }), "group_secrets");
  const seats: Seat[] = [
    { id: options.hostId, name: "Lobby Host" },
    ...Array.from({ length: options.cpus }, (_, i) => cpuSeat(i + 1)),
  ];
  const at = Date.parse(options.createdAt);
  check(
    await admin.from("group_members").insert(
      seats.map((s, i) => ({
        match_id: id,
        user_id: s.id,
        name: s.name,
        cpu: !!s.cpu,
        joined_at: new Date(at + i).toISOString(),
      })),
    ),
    "group_members",
  );
  return { id, seats };
}
