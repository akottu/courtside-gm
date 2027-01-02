/**
 * Group Gauntlet on the server (see src/domain/pvp/groupGauntlet for the rules). Each
 * GM's open round lives in group_gauntlet_runs, which only the server can
 * read or write; finished rounds go to group_gauntlet_rounds. A GM moves one
 * bid at a time, so a round can't be replayed, and its series is only
 * simulated once the draft is over.
 *
 * Every round's seed comes from the group's secret seed, so all GMs get the
 * same pool and the same CPU in a round.
 */
import "server-only";
import { createHash } from "crypto";
import { HttpError } from "./apiServer";
import { notifyMany } from "./notify";
import { playBotDraft } from "@/domain/pvp/botPlay";
import { normalizeDifficulty, type CpuDifficulty } from "@/domain/cpu/cpu";
import type { DraftState } from "@/domain/draft/draft";
import {
  aliveEntries,
  gauntletMoveSeeded,
  soloVsCpus,
  closeEntry,
  DEFAULT_GAUNTLET_HOURS,
  eliminationStandings,
  eliminationTier,
  isElimination,
  resolveEliminationRound,
  roundToPlay,
  scoreEliminationRound,
  withEliminationRound,
  GAUNTLET_ROUNDS,
  gauntletDone,
  gauntletRoundDraft,
  gauntletStandings,
  isGauntletMove,
  roundsCleared,
  scoreGauntletRound,
  tierOf,
  withRound,
  type EliminationInfo,
  type GauntletEntry,
  type GauntletMove,
  type GauntletRoundLog,
  type GauntletRoundSpec,
  type GauntletState,
} from "@/domain/pvp/groupGauntlet";
import { GROUP_RATING_KEYS } from "@/domain/pvp/groupRatings";
import {
  cpuDifficultyOf,
  groupSeedOf,
  loadGroup,
  MAX_RETRIES,
  settleGroup,
  writeGroup,
  type GroupRow,
  type MemberRow,
} from "./groupServer";
import { withSeed } from "@/domain/rng";
import { cutRoundRow } from "@/domain/pvp/groupGames";
import { saveGroupGames } from "./groupGameSave";
import { viablePools } from "@/domain/players/randomPool";
import type { SeriesResult } from "@/domain/simulation/simulation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_POOL } from "@/domain/types";

/** The seed for one round: the same for every GM in the group, and not guessable from another round's. */
export function roundSeed(groupSeed: string, round: number): string {
  return createHash("sha256").update(`${groupSeed}:gauntlet:${round}`).digest("hex");
}

/** The seven rounds, picked when the group is created: one pool for all of them, or a random pool each. */
export function pickGauntletRounds(category: string | null): GauntletRoundSpec[] {
  const pools = viablePools(10);
  const shuffled = [...pools].sort(() => Math.random() - 0.5);
  return Array.from({ length: GAUNTLET_ROUNDS }, (_, i) => ({
    category: category ?? shuffled[i % shuffled.length] ?? DEFAULT_POOL,
    difficulty: tierOf(i + 1).difficulty,
  }));
}

function playRound(seed: string, round: number, draft: DraftState) {
  return withSeed(roundSeed(seed, round), () => scoreGauntletRound(draft, round));
}

async function saveRound(
  db: SupabaseClient,
  matchId: string,
  userId: string,
  round: number,
  draft: DraftState,
  series: SeriesResult | null,
) {
  const { error } = await db
    .from("group_gauntlet_rounds")
    // Elimination rounds have no series; the column is required, so an empty object stands in.
    .upsert(
      { match_id: matchId, user_id: userId, round, draft, series: series ?? {} },
      { onConflict: "match_id,user_id,round" },
    );
  if (error) {
    console.warn("[gauntlet] couldn't save round:", error.message);
    return;
  }
  // The round against the CPU as the player's own game (history only; null for a CPU seat or an elimination round).
  const row = cutRoundRow({ id: matchId, mode: "gauntlet" }, userId, round, draft, series);
  if (row) await saveGroupGames(db, [row]);
}

/** A CPU seat plays its whole run at the start, at its own skill. */
async function playCpuRun(
  db: SupabaseClient,
  matchId: string,
  seed: string,
  g: GauntletState,
  entry: GauntletEntry,
): Promise<GauntletEntry> {
  const skill = normalizeDifficulty(cpuDifficultyOf(entry.userId));
  let e = entry;
  for (let round = 1; round <= GAUNTLET_ROUNDS && e.status === "playing"; round++) {
    const spec = g.rounds[round - 1];
    const { draft, series, log } = withSeed(roundSeed(seed, round), () => {
      const draft = playBotDraft(gauntletRoundDraft(spec), skill);
      return { draft, ...scoreGauntletRound(draft, round) };
    });
    await saveRound(db, matchId, entry.userId, round, draft, series);
    e = withRound(e, log);
  }
  return e;
}

/** Starts a Gauntlet group: everyone in, the first round open (CPU seats play it straight away). */
export async function startGauntlet(db: SupabaseClient, match: GroupRow, members: MemberRow[]): Promise<boolean> {
  const seed = await groupSeedOf(db, match.id);
  const base = match.gauntlet ?? { rounds: pickGauntletRounds(match.category), players: [], deadline: null };
  if (base.elimination) {
    const field = members.length;
    const elimination: EliminationInfo = { ...base.elimination, round: 1, field, results: [] };
    const rounds = [...base.rounds];
    rounds[0] = { ...rounds[0], difficulty: eliminationTier(field, field).difficulty };
    const deadline = new Date(Date.now() + elimination.roundHours * 3600_000).toISOString();
    let g: GauntletState = {
      ...base,
      rounds,
      deadline,
      elimination,
      players: members.map((m) => ({
        userId: m.user_id,
        name: m.name,
        cpu: m.cpu,
        status: "playing",
        inRound: null,
        log: [],
      })),
    };
    g = await playCpuSeatsRound(db, match.id, seed, g);
    if (
      !(await writeGroup(db, match, { status: "active", gauntlet: g, size: members.length, round_deadline: deadline }))
    )
      return false;
    await advanceElimination(db, match.id);
    return true;
  }
  const deadline = new Date(Date.now() + (base.hours ?? DEFAULT_GAUNTLET_HOURS) * 3600_000).toISOString();
  const g: GauntletState = { ...base, deadline, players: [] };
  for (const m of members) {
    const entry: GauntletEntry = {
      userId: m.user_id,
      name: m.name,
      cpu: m.cpu,
      status: "playing",
      inRound: null,
      log: [],
    };
    g.players.push(m.cpu ? await playCpuRun(db, match.id, seed, g, entry) : entry);
  }
  return writeGroup(db, match, { status: "active", gauntlet: g, size: members.length, round_deadline: deadline });
}

/** CPU seats still in play the open elimination round, at their own skill. */
async function playCpuSeatsRound(
  db: SupabaseClient,
  matchId: string,
  seed: string,
  g: GauntletState,
): Promise<GauntletState> {
  if (!isElimination(g)) return g;
  const round = g.elimination.round;
  const spec = g.rounds[round - 1];
  const players: GauntletEntry[] = [];
  for (const p of g.players) {
    if (!p.cpu || roundToPlay(g, p) === null) {
      players.push(p);
      continue;
    }
    const skill = normalizeDifficulty(cpuDifficultyOf(p.userId));
    const { draft, log } = withSeed(roundSeed(seed, round), () => {
      const draft = playBotDraft(gauntletRoundDraft(spec), skill);
      return { draft, log: scoreEliminationRound(draft, round) };
    });
    await saveRound(db, matchId, p.userId, round, draft, null);
    players.push(withEliminationRound(p, log));
  }
  return { ...g, players };
}

/**
 * Closes the open elimination round if it's ready (everyone still in has
 * played it, or its deadline passed), opens the next one, and keeps going
 * while CPU seats are the only ones left to play. Settles the group when one
 * GM is left. Safe to call any time; does nothing if the round isn't ready.
 */
export async function advanceElimination(db: SupabaseClient, id: string): Promise<void> {
  for (let i = 0; i < MAX_RETRIES + 20; i++) {
    const { match } = await loadGroup(db, id);
    if (match.status !== "active" || !match.gauntlet || !isElimination(match.gauntlet)) return;
    const g = match.gauntlet;
    const resolved = resolveEliminationRound(g, {
      now: Date.now(),
      deadlinePassed: deadlinePassed(g),
      pickPool: () => {
        const pools = viablePools(10);
        return pools[Math.floor(Math.random() * pools.length)] ?? DEFAULT_POOL;
      },
    });
    if (!resolved) return;
    if (resolved.done) {
      if (!(await writeGroup(db, match, { status: "done", gauntlet: resolved.gauntlet, round_deadline: null })))
        continue;
      const standings = eliminationStandings(resolved.gauntlet.players);
      const top = standings.find((s) => s.status === "cleared");
      await settleGroup(
        db,
        match,
        standings.map((s) => ({
          userId: s.userId,
          place: s.place,
          played: s.log.some((l) => !l.forfeit),
        })),
        {
          ratingKey: GROUP_RATING_KEYS.gauntlet,
          label: "The Cut",
          winnerName: top ? `${top.name} (last one standing)` : "Nobody",
        },
      );
      return;
    }
    const seed = await groupSeedOf(db, match.id);
    const next = await playCpuSeatsRound(db, match.id, seed, resolved.gauntlet);
    if (!(await writeGroup(db, match, { gauntlet: next, round_deadline: next.deadline }))) continue;
    notifyRoundOpen(match, next);
    // Loop: the new round may already be complete (CPU seats only), or not.
  }
}

/** Tells everyone still in (but not CPU seats) that the next round is open. Best effort. */
function notifyRoundOpen(match: GroupRow, g: GauntletState) {
  if (!isElimination(g)) return;
  const left = aliveEntries(g);
  notifyMany(
    left.filter((p) => !p.cpu).map((p) => p.userId),
    "your_turn",
    `The Cut: round ${g.elimination.round} is open`,
    `${left.length} GMs left. Lowest power is cut.`,
    `/group/${match.id}`,
  );
}

function requireGauntlet(match: GroupRow): GauntletState {
  if (match.mode !== "gauntlet" || !match.gauntlet) throw new HttpError(400, "This isn't a game of The Cut.");
  return match.gauntlet;
}

const deadlinePassed = (g: GauntletState) => Boolean(g.deadline) && Date.now() >= new Date(g.deadline!).getTime();

/** Applies `update` to one GM's entry, retrying on a lost version race. Finishes the group if that was the last run. */
async function updateEntry(
  db: SupabaseClient,
  id: string,
  userId: string,
  update: (e: GauntletEntry) => GauntletEntry,
): Promise<GauntletState> {
  for (let i = 0; i < MAX_RETRIES + 10; i++) {
    const { match } = await loadGroup(db, id);
    const g = requireGauntlet(match);
    const next = { ...g, players: g.players.map((p) => (p.userId === userId ? update(p) : p)) };
    if (await writeGroup(db, match, { gauntlet: next })) {
      if (isElimination(next)) await advanceElimination(db, id);
      else if (gauntletDone(next)) await finishGauntlet(db, id);
      return next;
    }
  }
  throw new HttpError(409, "The group changed. Try again.");
}

/** Closes the runs (at the deadline, or once everyone's out), places everyone, and settles. Runs once. */
export async function finishGauntlet(db: SupabaseClient, id: string): Promise<void> {
  for (let i = 0; i < MAX_RETRIES + 10; i++) {
    const { match } = await loadGroup(db, id);
    if (match.status !== "active") return;
    const g = requireGauntlet(match);
    if (isElimination(g)) return advanceElimination(db, id);
    if (!gauntletDone(g) && !deadlinePassed(g)) return;
    const players = g.players.map(closeEntry);
    const standings = gauntletStandings(players);
    if (!(await writeGroup(db, match, { status: "done", gauntlet: { ...g, players }, round_deadline: null }))) continue;
    const top = standings[0];
    await settleGroup(
      db,
      match,
      standings.map((s) => ({ userId: s.userId, place: s.place, played: s.log.some((l) => !l.forfeit) })),
      {
        ratingKey: GROUP_RATING_KEYS.gauntlet,
        label: "Gauntlet",
        winnerName: top ? `${top.name} (${roundsCleared(top)}/${GAUNTLET_ROUNDS} rounds)` : "Someone",
      },
    );
    return;
  }
}

interface RunRow {
  round: number;
  draft: DraftState | null;
  version: number;
}

async function loadRun(db: SupabaseClient, matchId: string, userId: string): Promise<RunRow | null> {
  const { data, error } = await db
    .from("group_gauntlet_runs")
    .select("round, draft, version")
    .eq("match_id", matchId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new HttpError(500, error.message);
  return (data as RunRow | null) ?? null;
}

/** The viewer's seat, checked: in the group, still climbing, before the deadline. */
async function playable(db: SupabaseClient, id: string, userId: string) {
  const { match } = await loadGroup(db, id);
  const g = requireGauntlet(match);
  const entry = g.players.find((p) => p.userId === userId);
  if (!entry) throw new HttpError(403, "You're not in this game.");
  if (match.status !== "active") throw new HttpError(400, "This game isn't running.");
  if (deadlinePassed(g)) {
    await finishGauntlet(db, id);
    throw new HttpError(400, isElimination(g) ? "Time's up on this round." : "Time's up on this Gauntlet.");
  }
  const round = roundToPlay(g, entry);
  if (round === null)
    throw new HttpError(
      400,
      isElimination(g)
        ? entry.status === "playing"
          ? "You've played this round. Waiting on the others."
          : "You've been cut from this one."
        : "Your run is over.",
    );
  return { match, g, entry, round };
}

/** Opens (or resumes) the viewer's draft for their next round. */
export async function gauntletPlay(db: SupabaseClient, userId: string, id: string) {
  const { match, g, entry, round } = await playable(db, id, userId);
  const [run, seed] = await Promise.all([loadRun(db, match.id, userId), groupSeedOf(db, match.id)]);
  // Against CPUs only, the browser gets the round's seed and plays each move at once, sending it here
  // behind (no wait on every bid). Never with other people in the group: the seed shows the CPU's bids.
  const local = soloVsCpus(g) ? { seed: roundSeed(seed, round) } : {};
  if (run && run.round === round && run.draft) return { round, draft: run.draft, version: run.version, ...local };

  const draft = withSeed(roundSeed(seed, round), () => gauntletRoundDraft(g.rounds[round - 1]));
  const version = (run?.version ?? 0) + 1;
  const { error } = await db
    .from("group_gauntlet_runs")
    .upsert(
      { match_id: match.id, user_id: userId, round, draft, version, updated_at: new Date().toISOString() },
      { onConflict: "match_id,user_id" },
    );
  if (error) throw new HttpError(500, error.message);
  if (entry.inRound !== round) await updateEntry(db, id, userId, (e) => ({ ...e, inRound: round }));
  return { round, draft, version, ...local };
}

/**
 * One bid, pass or slot in the viewer's open round. Returns every state up to
 * their next decision; when the draft finishes, the series and the log line.
 */
export async function gauntletMove(
  db: SupabaseClient,
  userId: string,
  body: { id: string; round: unknown; version: unknown; move: unknown },
): Promise<Record<string, unknown>> {
  if (!isGauntletMove(body.move)) throw new HttpError(400, "Bad move.");
  // All three at once (every bid waits on this): one trip to the database rather than two.
  // The game's own checks still answer first, so an unknown or closed game says so.
  const later = <T>(p: Promise<T>) =>
    p.then(
      (value) => () => value,
      (err: unknown) => (): T => {
        throw err;
      },
    );
  const runP = later(loadRun(db, body.id, userId));
  const seedP = later(groupSeedOf(db, body.id));
  const { match, round } = await playable(db, body.id, userId);
  if (Number(body.round) !== round) throw new HttpError(409, "That round is already over. Reload.");
  const [run, seed] = [(await runP)(), (await seedP)()];
  if (!run || run.round !== round || !run.draft) throw new HttpError(409, "Start the round first.");
  if (Number(body.version) !== run.version) throw new HttpError(409, "Your draft is out of date. Reload.");

  let frames: DraftState[];
  try {
    frames = gauntletMoveSeeded(roundSeed(seed, round), run.draft, body.move as GauntletMove);
  } catch (err) {
    throw new HttpError(400, (err as Error).message);
  }
  const final = frames[frames.length - 1];
  const done = final.phase === "done";
  const { data: saved, error } = await db
    .from("group_gauntlet_runs")
    .update({ draft: done ? null : final, version: run.version + 1, updated_at: new Date().toISOString() })
    .eq("match_id", match.id)
    .eq("user_id", userId)
    .eq("version", run.version)
    .select("version");
  if (error) throw new HttpError(500, error.message);
  if ((saved ?? []).length !== 1) throw new HttpError(409, "Your draft is out of date. Reload.");
  if (!done) return { frames, version: run.version + 1 };

  if (isElimination(match.gauntlet!)) {
    const log = scoreEliminationRound(final, round);
    await saveRound(db, match.id, userId, round, final, null);
    await updateEntry(db, body.id, userId, (e) => withEliminationRound(e, log));
    const { match: after } = await loadGroup(db, body.id);
    return { frames, version: run.version + 1, log, gauntlet: after.gauntlet };
  }
  const { series, log } = playRound(seed, round, final);
  await saveRound(db, match.id, userId, round, final, series);
  const next = await updateEntry(db, body.id, userId, (e) => withRound(e, log));
  return { frames, version: run.version + 1, series, log, gauntlet: next };
}

/** Anyone can close the group once the deadline has passed. */
export async function gauntletClose(db: SupabaseClient, id: string): Promise<void> {
  await finishGauntlet(db, id);
}

/**
 * One GM's finished round: rosters, draft and series. You can see a round
 * once you've played it yourself (so nobody scouts a round ahead), or
 * anything once the Gauntlet is over.
 */
export async function gauntletRound(
  db: SupabaseClient,
  viewerId: string,
  body: { id: string; userId: unknown; round: unknown },
) {
  const { match } = await loadGroup(db, body.id);
  const g = requireGauntlet(match);
  const target = String(body.userId);
  const round = Number(body.round);
  const viewer = g.players.find((p) => p.userId === viewerId);
  const done = match.status === "done";
  if (!done && !viewer) throw new HttpError(403, "You're not in this game.");
  const seen = (e: GauntletEntry | undefined) =>
    Boolean(e?.log.some((l: GauntletRoundLog) => l.round === round && !l.forfeit));
  const closed = isElimination(g) && g.elimination.results.some((r) => r.round === round);
  if (!done && !closed && target !== viewerId && !seen(viewer))
    throw new HttpError(403, "Play this round yourself to see how others did in it.");
  const { data } = await db
    .from("group_gauntlet_rounds")
    .select("draft, series")
    .eq("match_id", match.id)
    .eq("user_id", target)
    .eq("round", round)
    .maybeSingle();
  if (!data) throw new HttpError(404, "No round there.");
  const series = data.series && (data.series as { games?: unknown }).games ? (data.series as SeriesResult) : null;
  return { draft: data.draft as DraftState, series };
}

/**
 * A bot plays its whole run in one go (src/server/botTick calls this while it's
 * online), at its own skill, through the same rounds as everyone else.
 */
export async function playBotRun(
  db: SupabaseClient,
  matchId: string,
  bot: { id: string; skill: CpuDifficulty },
): Promise<boolean> {
  const { match } = await loadGroup(db, matchId);
  if (match.status !== "active" || match.mode !== "gauntlet" || !match.gauntlet) return false;
  const entry = match.gauntlet.players.find((p) => p.userId === bot.id);
  if (!entry || entry.status !== "playing") return false;
  const seed = await groupSeedOf(db, match.id);
  if (isElimination(match.gauntlet)) {
    // Elimination: the bot plays only the open round, like everyone else.
    const g = match.gauntlet;
    const round = roundToPlay(g, entry);
    if (round === null) return false;
    const spec = g.rounds[round - 1];
    const { draft, log } = withSeed(roundSeed(seed, round), () => {
      const draft = playBotDraft(gauntletRoundDraft(spec), bot.skill);
      return { draft, log: scoreEliminationRound(draft, round) };
    });
    await saveRound(db, match.id, bot.id, round, draft, null);
    await updateEntry(db, matchId, bot.id, (cur) =>
      roundToPlay(g, cur) === round ? withEliminationRound(cur, log) : cur,
    );
    return true;
  }
  const logs: GauntletRoundLog[] = [];
  let e = entry;
  for (let round = roundsCleared(entry) + 1; round <= GAUNTLET_ROUNDS && e.status === "playing"; round++) {
    const spec = match.gauntlet.rounds[round - 1];
    const { draft, series, log } = withSeed(roundSeed(seed, round), () => {
      const draft = playBotDraft(gauntletRoundDraft(spec), bot.skill);
      return { draft, ...scoreGauntletRound(draft, round) };
    });
    await saveRound(db, match.id, bot.id, round, draft, series);
    logs.push(log);
    e = withRound(e, log);
  }
  await updateEntry(db, matchId, bot.id, (cur) => (cur.status === "playing" ? logs.reduce(withRound, cur) : cur));
  return true;
}
