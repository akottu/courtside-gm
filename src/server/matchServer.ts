import "server-only";
import { modeEngine } from "@/domain/modes/modeEngines";
import { tagging } from "@/domain/modes/franchiseTag";
import { gameCoins } from "@/domain/progression/coins";
import { isUuid } from "@/domain/ids";
import { FRIEND_HREF } from "@/domain/modes/catalog";
import { randomUUID } from "crypto";
import { kFor } from "@/domain/pvp/rating";
import { notify } from "./notify";
import { isValidPoolId, poolName, poolSize } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { gameMode, isGameMode, LIVE_ONLY_MODES, modeStrength, type GameModeId } from "@/domain/modes/modes";
import { fallingOpenPrice, fallingPriceAt, fallingRoundMs } from "@/domain/modes/fallingPrice";
import { WAR_LIVE_SECONDS } from "@/domain/modes/biddingWar";
import { HINT_COSTS, isHintType, redactState, revealHint, type RevealedHints } from "@/domain/modes/mystery";
import { grant } from "./coinLedger";
import { canUserPlayPool, playablePools } from "./serverPoolCheck";
import { sendEmailToUser } from "./sendEmail";
import { pvpTurnEmail } from "./emailTemplates";
import type { BidAction, DraftState } from "@/domain/draft/draft";
import {
  ASYNC_LOBBY_MS,
  ASYNC_MOVE_MS,
  RECAP_CLAIM_MS,
  canCallOff,
  canCallTime,
  canClaimForfeit,
  cpuSides,
  eloChange,
  ELO_START,
  LIVE_LOBBY_MS,
  LIVE_PLACE_SECONDS,
  makeJoinCode,
  matchMode,
  shotClockOf,
  SHOT_CLOCK_OPTIONS,
  missesToTakeover,
  sideOf,
  sidesOwing,
  type MatchRow,
} from "@/domain/pvp/pvp";
import type { Side } from "@/domain/types";
import {
  afterBidPatch,
  afterListPatch,
  autoNominatePatch,
  autoPlacePatch,
  autoStealPatch,
  cpuStealFor,
  stealPatch,
  cpuWarRaises,
  warPatch,
  warTimeoutPatch,
  cpuNominationIdFor,
  nominatePatch,
  cpuActionFor,
  cpuListFor,
  deficitHandicap,
  finishWrites,
  joinPatch,
  placePatch,
  sealedPool,
  validateBid,
  validateList,
  type MatchPatch,
} from "@/domain/pvp/pvpEngine";
import type { SealedBid } from "@/domain/pvp/pvp";
import { bidAmountOf, displayName, HttpError } from "./apiServer";
import { requireModeOpen } from "./modeUnlocks";
import { requireRoomForWaitingGame } from "./openGames";
import { buildPrompt as buildRecapPrompt, recapPlayers, SYSTEM_HEAD_TO_HEAD, writeRecap } from "./recapAI";
import { RECAP_FORMATS, recapFormatOf } from "@/domain/recap/recapShared";
import { draftBoxScores } from "@/domain/simulation/draftBoxScores";
import { categoryName } from "@/domain/simulation/stats";
import { botOf, botRoll, isBot, onlineBots, type Bot } from "@/domain/pvp/bots";
import type { SupabaseClient } from "@supabase/supabase-js";
import { siteAddress } from "@/server/config";
import { storedMatchMode } from "@/domain/modes/storedModes";

// Head-to-head moves. Every write to a match happens here, with the service
// role, after checking who the caller is and that the move is legal. Bids are
// stored where only their owner can read them, and a round is resolved only
// once both are in, so neither player's browser ever sees the other's bid
// early. Writes are version-checked so two near-simultaneous bids can't
// resolve the same round twice.
// The recap op waits on the model (up to ~15s); everything else is quick.

const MAX_RETRIES = 5;

export type MatchBody =
  | {
      op: "create";
      category?: string | null;
      format?: string;
      visibility?: string;
      mode?: string;
      shotClock?: number;
      inviteeId?: string;
    }
  | { op: "quick"; category?: string | null; format?: string; mode?: string; shotClock?: number }
  | { op: "decline"; id: string }
  | { op: "hint"; id: string; hint: string }
  | { op: "timeout"; id: string }
  | { op: "list"; id: string; bids: unknown }
  | { op: "join"; id: string }
  | { op: "bid"; id: string; passed: boolean; amount?: number }
  | { op: "grab"; id: string; turn?: unknown }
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

async function loadMatch(db: SupabaseClient, id: string): Promise<MatchRow> {
  if (!isUuid(id)) throw new HttpError(400, "Bad match id.");
  const { data, error } = await db.from("matches").select("*").eq("id", id).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!data) throw new HttpError(404, "Match not found.");
  const { data: secret } = await db.from("match_secrets").select("seed").eq("match_id", id).maybeSingle();
  if (!secret) throw new HttpError(500, "Match is missing its seed.");
  const match = { ...(data as MatchRow), seed: secret.seed as string };
  // Mystery: the row holds a masked draft; the real one is kept per version.
  if (isMystery(match) && match.state) {
    const { data: real } = await db
      .from("match_secret_states")
      .select("state")
      .eq("match_id", id)
      .eq("version", match.version)
      .maybeSingle();
    if (!real) throw new HttpError(500, "Mystery match is missing its hidden draft.");
    match.state = real.state as MatchRow["state"];
  }
  return match;
}

const isMystery = (match: Pick<MatchRow, "mode">) => modeEngine(matchMode(match)).hiddenPlayers === true;
const isFalling = (match: Pick<MatchRow, "mode">) => modeEngine(matchMode(match)).bidding === "falling";
const isWar = (match: Pick<MatchRow, "mode">) => modeEngine(matchMode(match)).bidding === "war";

/**
 * Whenever a write opens a new move (a bidding round, or the sealed lists),
 * the clock restarts: the shot clock in live matches, a day in async ones.
 * The server owns the deadline; clients only display it.
 */
function withClock(match: MatchRow, patch: MatchPatch): Record<string, unknown> {
  if (!patch.state) {
    // Matches from before move clocks: the first move made starts one.
    const status = patch.status ?? match.status;
    if (status === "active" && !match.round_deadline && match.format !== "live") {
      return { ...patch, round_deadline: new Date(Date.now() + ASYNC_MOVE_MS).toISOString() };
    }
    return patch;
  }
  const phase = patch.state.phase;
  const open =
    (patch.status ?? match.status) === "active" &&
    (phase === "bidding" || phase === "placing" || phase === "nominating" || phase === "stealing");
  // A live match doesn't start its clock until both players say they're ready.
  const ready =
    match.format !== "live" || ((patch.host_ready ?? match.host_ready) && (patch.guest_ready ?? match.guest_ready));
  const ms =
    match.format !== "live"
      ? ASYNC_MOVE_MS
      : phase === "placing" || phase === "stealing"
        ? LIVE_PLACE_SECONDS * 1000
        : isFalling(match)
          ? // Falling Price: the player is up until the price has run down to $0 (src/domain/modes/fallingPrice).
            fallingRoundMs(fallingOpenPrice(patch.state.userBudget, patch.state.cpuBudget))
          : isWar(match) && phase === "bidding"
            ? // Bidding War: each turn in the auction gets its own short clock.
              WAR_LIVE_SECONDS * 1000
            : shotClockOf(match) * 1000;
  return { ...patch, round_deadline: open && ready ? new Date(Date.now() + ms).toISOString() : null };
}

/** Version-checked write. Returns false if someone else moved first. */
async function writeMatch(
  db: SupabaseClient,
  match: MatchRow,
  patch: MatchPatch,
  opts: { keepClock?: boolean } = {},
): Promise<boolean> {
  // keepClock: a change that isn't a move (buying a hint) leaves the clock running.
  const update: Record<string, unknown> = {
    ...(opts.keepClock ? patch : withClock(match, patch)),
    version: match.version + 1,
    ...(opts.keepClock ? {} : { last_move_at: new Date().toISOString() }),
  };
  const next = match.version + 1;

  // Mystery: store the real draft for the next version first (that insert is
  // the lock: a racing write can't insert the same version), then write the
  // row players read with the draft masked while it's still in play.
  const real = patch.state ?? match.state;
  const hide = isMystery(match) && real !== null;
  if (hide) {
    const ins = await db.from("match_secret_states").insert({ match_id: match.id, version: next, state: real });
    if (ins.error?.code === "23505") return false;
    if (ins.error) throw new HttpError(500, ins.error.message);
    const status = patch.status ?? match.status;
    update.state = status === "active" ? redactState(real) : real;
  }

  const { data, error } = await db
    .from("matches")
    .update(update)
    .eq("id", match.id)
    .eq("version", match.version)
    .select("id");
  if (error) throw new HttpError(500, error.message);
  const ok = (data ?? []).length === 1;
  if (!ok && hide) await db.from("match_secret_states").delete().eq("match_id", match.id).eq("version", next);
  return ok;
}

// Ratings are per game mode, however the game was played: a Blacktop win
// moves only the Blacktop rating, whether it was async, live or sealed.
async function applyRatings(
  db: SupabaseClient,
  match: MatchRow,
  hostWon: boolean,
  changes: { host: number; guest: number },
) {
  const current = await ratingRows(db, match);
  const rows = [
    { user_id: match.host_id, change: changes.host, won: hostWon },
    { user_id: match.guest_id as string, change: changes.guest, won: !hostWon },
  ].map(({ user_id, change, won }) => {
    const cur = current.find((r) => r.user_id === user_id) ?? { rating: ELO_START, wins: 0, losses: 0 };
    return {
      user_id,
      format: matchMode(match),
      rating: cur.rating + change,
      wins: cur.wins + (won ? 1 : 0),
      losses: cur.losses + (won ? 0 : 1),
      updated_at: new Date().toISOString(),
    };
  });
  const { error } = await db.from("ratings").upsert(rows, { onConflict: "user_id,format" });
  if (error) console.warn("[match] couldn't update ratings:", error.message);
  await db
    .from("matches")
    .update({ host_rating_change: changes.host, guest_rating_change: changes.guest })
    .eq("id", match.id);
  // Where each rating ended up, for "1015 → 1000 (−15)". Separate, so a
  // database without db/schema/04-matches.sql still records the changes.
  const after = (id: string) => rows.find((r) => r.user_id === id)?.rating ?? null;
  const { error: afterError } = await db
    .from("matches")
    .update({ host_rating_after: after(match.host_id), guest_rating_after: after(match.guest_id as string) })
    .eq("id", match.id);
  if (afterError)
    console.warn("[match] couldn't record ratings after (run db/schema/04-matches.sql):", afterError.message);
}

async function ratingRows(db: SupabaseClient, match: MatchRow) {
  const { data } = await db
    .from("ratings")
    .select("user_id, rating, wins, losses")
    .eq("format", matchMode(match))
    .in("user_id", [match.host_id, match.guest_id]);
  return (data ?? []) as { user_id: string; rating: number; wins: number; losses: number }[];
}

async function ratingsOf(db: SupabaseClient, match: MatchRow) {
  const rows = await ratingRows(db, match);
  const row = (id: string | null) => rows.find((x) => x.user_id === id);
  const r = (id: string | null) => row(id)?.rating ?? ELO_START;
  const n = (id: string | null) => (row(id)?.wins ?? 0) + (row(id)?.losses ?? 0);
  return {
    host: r(match.host_id),
    guest: r(match.guest_id),
    hostGames: n(match.host_id),
    guestGames: n(match.guest_id),
  };
}

/** Both sides' changes for a match decided off the board (a forfeit or a resignation). */
function offBoardChanges(ratings: Awaited<ReturnType<typeof ratingsOf>>, match: MatchRow, hostWon: boolean) {
  const gap = handicapGap(match);
  return {
    host: eloChange(ratings.host, ratings.guest, hostWon ? 1 : 0, kFor(ratings.hostGames), gap),
    guest: eloChange(ratings.guest, ratings.host, hostWon ? 0 : 1, kFor(ratings.guestGames), -gap),
  };
}

// Runs once, by whichever request made the version-checked move that ended
// the draft — nobody else can win that write, so this can't double-count.
async function finishMatch(db: SupabaseClient, match: MatchRow, patch: MatchPatch) {
  if (patch.status !== "done" || !patch.state || !patch.series) return;
  const ratings = await ratingsOf(db, match);
  const w = finishWrites(match, patch.state, patch.series, ratings);
  // A seat the CPU finished for its absent owner can lose rating but never
  // gain it: if that seat won, the match goes unrated. (Bots always play
  // their own seat, so their games are rated like anyone's.)
  const hostWon = patch.series.winner === "user";
  const winnerCpu = hostWon ? (patch.host_cpu ?? match.host_cpu) : (patch.guest_cpu ?? match.guest_cpu);
  const winnerBot = isBot(hostWon ? match.host_id : match.guest_id);
  // Matches from when X-Factor was a setting on another mode were never rated.
  // (X-Factor the mode is rated like any other.)
  if (!match.xfactor && (!winnerCpu || winnerBot)) {
    await applyRatings(db, match, patch.series.winner === "user", {
      host: w.hostRatingChange,
      guest: w.guestRatingChange,
    });
    // Each side's game row carries its change too, as CPU games do (game history, the activity feed).
    w.games[0].rating_change = w.hostRatingChange;
    w.games[1].rating_change = w.guestRatingChange;
  }
  const { error } = await db.from("games").insert(w.games);
  if (error) console.warn("[match] couldn't save game rows:", error.message);

  // Coins for each person in it, by the match's mode, through the ledger like every
  // other award: once per match (its id is the ref) and held to the daily cap.
  for (const g of w.games) {
    if (!g.user_id) continue;
    const amount = gameCoins({
      won: g.user_won as boolean,
      isPvp: true,
      seriesResult: g.series_result as string,
      mode: matchMode(match),
    }).total;
    try {
      await grant(db, g.user_id as string, "pvp", match.id, amount);
    } catch (err) {
      // A failed award mustn't undo the finished match; it's logged for a look.
      console.warn("[match] couldn't award coins:", err instanceof Error ? err.message : err);
    }
  }

  // Notify both players the match is done
  const series = patch.series;
  const result = `${series.userWins}-${series.cpuWins}`;
  if (match.host_id) {
    const won = series.winner === "user";
    notify(
      match.host_id,
      "match_complete",
      won ? `You won ${result}!` : `You lost ${result}`,
      `vs ${match.guest_name ?? "opponent"}`,
      `/match/${match.id}`,
    );
  }
  if (match.guest_id) {
    const won = series.winner !== "user";
    notify(
      match.guest_id,
      "match_complete",
      won ? `You won ${result}!` : `You lost ${result}`,
      `vs ${match.host_name ?? "opponent"}`,
      `/match/${match.id}`,
    );
  }
}

/** The requested mode, if it's one that can be played head-to-head yet. */
function modeOf(id: unknown) {
  const mode = gameMode(isGameMode(id) ? (id as GameModeId) : "standard");
  if (!mode.available) throw new HttpError(400, `${mode.name} isn't playable head-to-head yet.`);
  return mode;
}

/** Deficit: the host's handicap relative to the guest, for one-sided rating changes. */
const handicapGap = (match: MatchRow) => deficitHandicap(match, match.state).host;

type SeatFields = { misses: "host_misses" | "guest_misses"; cpu: "host_cpu" | "guest_cpu"; id: "host_id" | "guest_id" };
const seat = (side: Side): SeatFields =>
  side === "user"
    ? { misses: "host_misses", cpu: "host_cpu", id: "host_id" }
    : { misses: "guest_misses", cpu: "guest_cpu", id: "guest_id" };

/** Resolves a bidding round once both bids for `turn` are in (or records the one that is). */
async function resolveBids(db: SupabaseClient, id: string, turn: number): Promise<void> {
  for (let i = 0; i < MAX_RETRIES; i++) {
    const current = await loadMatch(db, id);
    if (current.turn !== turn || current.status !== "active") return; // already resolved
    const { data: bids } = await db
      .from("match_bids")
      .select("user_id, passed, amount")
      .eq("match_id", current.id)
      .eq("turn", turn);
    const toAction = (uid: string | null): BidAction | null => {
      const b = (bids ?? []).find((x) => x.user_id === uid);
      return b ? (b.passed ? { passed: true } : { passed: false, amount: b.amount as number }) : null;
    };
    const patch = afterBidPatch(current, toAction(current.host_id), toAction(current.guest_id));
    if (await writeMatch(db, current, patch)) {
      await finishMatch(db, current, patch);
      return;
    }
  }
  // The bid is stored either way; the other player's request resolves it.
}

/** Resolves the sealed lists once both are in (or records the one that is). */
async function resolveLists(db: SupabaseClient, id: string, turn: number): Promise<void> {
  for (let i = 0; i < MAX_RETRIES; i++) {
    const current = await loadMatch(db, id);
    if (current.turn !== turn || current.status !== "active") return;
    const { data: rows } = await db
      .from("match_bids")
      .select("user_id, list")
      .eq("match_id", current.id)
      .eq("turn", turn);
    const listOf = (uid: string | null) =>
      ((rows ?? []).find((r) => r.user_id === uid)?.list as SealedBid[] | undefined) ?? null;
    const patch = afterListPatch(current, listOf(current.host_id), listOf(current.guest_id));
    if (await writeMatch(db, current, patch)) {
      await finishMatch(db, current, patch);
      return;
    }
  }
}

/**
 * Makes every move owed by a seat the CPU is playing, so nobody waits on an
 * absent player. If the CPU would be playing both seats, nobody is left, and
 * the match is called off.
 */
/**
 * In an async game a bot takes its time like a person would: each move comes
 * 5–15 minutes after the last thing that happened in the game. (Live games,
 * and the CPU covering for an absent player, move at once.) Until then the
 * bot tick (src/server/botTick) comes back for it.
 */
export const BOT_ASYNC_DELAY_MIN = 5;
export const BOT_ASYNC_DELAY_MAX = 15;

function seatReady(m: MatchRow, uid: string | null, now = Date.now()): boolean {
  if (!isBot(uid) || m.format === "live") return true;
  // Two bots playing each other don't wait on each other: their game moves along with each pass.
  if (botVsBot(m)) return true;
  const minutes =
    BOT_ASYNC_DELAY_MIN + botRoll(m.id, m.turn, m.state?.phase ?? "") * (BOT_ASYNC_DELAY_MAX - BOT_ASYNC_DELAY_MIN);
  return now >= new Date(m.last_move_at).getTime() + minutes * 60_000;
}

/** Both seats are AI GMs (they play each other; src/server/botTick). */
const botVsBot = (m: Pick<MatchRow, "host_id" | "guest_id">) => isBot(m.host_id) && isBot(m.guest_id);

/** After a bot's move in an async game, the other player hears it's their turn. */
function tellOpponent(m: MatchRow, botId: string | null) {
  if (!isBot(botId) || m.format === "live") return;
  const opp = m.host_id === botId ? m.guest_id : m.host_id;
  if (isBot(opp)) return;
  const name = m.host_id === botId ? m.host_name : m.guest_name;
  if (opp) notify(opp, "your_turn", `${name ?? "Your opponent"} made a move`, "It's your turn", `/match/${m.id}`);
}

async function playCpuSeats(db: SupabaseClient, id: string): Promise<MatchRow | null> {
  for (let step = 0; step < 12; step++) {
    const m = await loadMatch(db, id);
    if (m.status !== "active" || !m.state) return m;
    const cpu = cpuSides(m);
    if (cpu.length === 0) return m;
    // The CPU covering for two absent people calls it off; two bots play it out.
    if (cpu.length === 2 && !botVsBot(m)) {
      await writeMatch(db, m, { status: "cancelled" });
      return null;
    }
    const s = m.state;
    if (s.phase === "nominating" && s.nomination) {
      // A CPU or bot seat's turn to nominate: it puts a player up and bids on them in one move.
      const nominator = s.nomination.next;
      const uid = m[seat(nominator).id];
      if (!cpu.includes(nominator) || !seatReady(m, uid)) return m;
      const skill = botOf(uid ?? "")?.skill ?? "all-star";
      const pid = cpuNominationIdFor(m, nominator, skill);
      if (pid === null) return m;
      const patch = nominatePatch(m, uid as string, pid);
      if (!(await writeMatch(db, m, patch))) continue;
      if (s.snake || s.cut || s.pick || tagging(s)) {
        // Snake Draft, You Cut I Choose, Pick Auction's picks, Franchise Tag's tags: the nomination was the whole move.
        await finishMatch(db, m, patch);
        tellOpponent(m, uid);
        continue;
      }
      const after = { ...m, state: patch.state! };
      const a = cpuActionFor(after, nominator, skill);
      await db
        .from("match_bids")
        .insert({ match_id: m.id, turn: m.turn, user_id: uid, passed: a.passed, amount: a.passed ? 0 : a.amount });
      tellOpponent(m, uid);
      await resolveBids(db, id, m.turn);
      continue;
    }
    if (s.phase === "placing") {
      if (!s.pendingSide || !cpu.includes(s.pendingSide)) return m;
      const placer = m[seat(s.pendingSide).id];
      if (!seatReady(m, placer)) return m;
      const patch = autoPlacePatch(m);
      if (await writeMatch(db, m, patch)) {
        await finishMatch(db, m, patch);
        tellOpponent(m, placer);
      }
      continue;
    }
    if (s.phase === "stealing") {
      // A CPU or bot seat decides on a steal at its own level.
      if (!s.pendingSide || !cpu.includes(s.pendingSide)) return m;
      const thief = m[seat(s.pendingSide).id];
      if (!seatReady(m, thief)) return m;
      const patch = stealPatch(m, thief as string, cpuStealFor(m, botOf(thief ?? "")?.skill ?? "all-star"));
      if (await writeMatch(db, m, patch)) {
        await finishMatch(db, m, patch);
        tellOpponent(m, thief);
      }
      continue;
    }
    if (s.phase === "bidding" && s.war) {
      // Bidding War: a CPU or bot seat on its turn raises within its bid on him, or drops out.
      if (!cpu.includes(s.war.turn)) return m;
      const uid = m[seat(s.war.turn).id];
      if (!seatReady(m, uid)) return m;
      const patch = warPatch(m, uid as string, cpuWarRaises(m, botOf(uid ?? "")?.skill ?? "all-star"));
      if (await writeMatch(db, m, patch)) {
        await finishMatch(db, m, patch);
        tellOpponent(m, uid);
      }
      continue;
    }
    const owed = sidesOwing(m).filter((side) => cpu.includes(side) && seatReady(m, m[seat(side).id]));
    if (s.phase !== "bidding" || owed.length === 0) return m;
    for (const side of owed) {
      const uid = m[seat(side).id];
      // A bot plays at its own skill; the CPU covering for an absent player, at All-Star.
      const skill = botOf(uid ?? "")?.skill ?? "all-star";
      const row: Record<string, unknown> =
        m.format === "sealed"
          ? { match_id: m.id, turn: m.turn, user_id: uid, passed: false, amount: 0, list: cpuListFor(m, side, skill) }
          : isFalling(m)
            ? // Falling Price runs on a live clock: a seat the CPU covers lets the clock run (passes).
              { match_id: m.id, turn: m.turn, user_id: uid, passed: true, amount: 0 }
            : (() => {
                const a = cpuActionFor(m, side, skill);
                return {
                  match_id: m.id,
                  turn: m.turn,
                  user_id: uid,
                  passed: a.passed,
                  amount: a.passed ? 0 : a.amount,
                };
              })();
      const ins = await db.from("match_bids").insert(row);
      if (ins.error && ins.error.code !== "23505") throw new HttpError(500, ins.error.message);
      if (!ins.error) tellOpponent(m, uid);
    }
    if (m.format === "sealed") await resolveLists(db, id, m.turn);
    else await resolveBids(db, id, m.turn);
  }
  // Twelve moves made: the match changed since it was last read.
  return null;
}

/** A player moved: they're back in charge of their seat and their miss count clears. */
/**
 * Snake Draft (a pick), You Cut I Choose (a player into Team A, or the choice),
 * Pick Auction (the pick a won round gives) and Franchise Tag (a tag): the whole move, no bids.
 */
async function snakePick(db: SupabaseClient, first: MatchRow, userId: string, playerId: number): Promise<{ ok: true }> {
  let match = first;
  for (let i = 0; i < MAX_RETRIES; i++) {
    if (i > 0) match = await loadMatch(db, first.id);
    const patch = nominatePatch(match, userId, playerId);
    if (await writeMatch(db, match, patch)) {
      await finishMatch(db, match, patch);
      const after = await loadMatch(db, match.id);
      const opponentId = userId === after.host_id ? after.guest_id : after.host_id;
      const opponentCpu = userId === after.host_id ? after.guest_cpu : after.host_cpu;
      const myName = (userId === after.host_id ? after.host_name : after.guest_name) ?? "Your opponent";
      // Only once it's their pick (a side picks twice in a row at the turns).
      const theirTurn = after.state?.nomination?.next === (userId === after.host_id ? "cpu" : "user");
      if (after.format !== "live" && after.status === "active" && theirTurn && opponentId && !opponentCpu)
        notify(opponentId, "your_turn", `${myName} made their move`, "It's your turn", `/match/${after.id}`);
      await backInControl(db, match.id, userId);
      await playCpuSeats(db, match.id);
      return { ok: true };
    }
  }
  throw new HttpError(409, "The match changed. Try again.");
}

async function backInControl(db: SupabaseClient, id: string, userId: string): Promise<void> {
  for (let i = 0; i < MAX_RETRIES; i++) {
    const m = await loadMatch(db, id);
    const side = sideOf(m, userId);
    if (!side) return;
    const f = seat(side);
    if (!m[f.cpu] && !m[f.misses]) return;
    if (await writeMatch(db, m, { [f.cpu]: false, [f.misses]: 0 } as MatchPatch)) return;
  }
}

/** Blacktop's one game: the box score, so the AI recap can say who scored. */
function singleGameBox(state: DraftState, games: { game: number; userScore: number; cpuScore: number }[]) {
  if (!RECAP_FORMATS[recapFormatOf(state.userRoster)].single || games.length !== 1) return {};
  const box = draftBoxScores(state, games)[0];
  const lines = (t: typeof box.user) => t.lines.map(({ name, pts, reb, ast }) => ({ name, pts, reb, ast }));
  return { box: { a: lines(box.user), b: lines(box.cpu) } };
}

export async function handleMatch(
  db: SupabaseClient,
  userId: string,
  body: MatchBody,
): Promise<Record<string, unknown>> {
  switch (body.op) {
    case "create": {
      const mode = modeOf(body.mode);
      // No pool given: a random one big enough for the mode. Online's is from every
      // pool; a friend game's from the host's own (the pool picker's Random says so).
      const randomPool = !body.category;
      const online = body.visibility === "public" && !body.inviteeId;
      const category =
        body.category ??
        (online ? pickRandomPool(mode.poolSize) : pickRandomPool(mode.poolSize, await playablePools(db, userId)));
      if (!isValidPoolId(category)) throw new HttpError(400, "Unknown pool.");
      if (poolSize(category) < mode.poolSize)
        throw new HttpError(400, `${poolName(category)} is too small for ${mode.name}.`);
      if (!randomPool && !(await canUserPlayPool(db, userId, category)))
        throw new HttpError(403, "You haven't unlocked that pool yet.");
      // Falling Price is a live auction: played live, whatever was asked for.
      const format = LIVE_ONLY_MODES.includes(mode.id)
        ? "live"
        : body.format === "rounds" || body.format === "live"
          ? body.format
          : "sealed";
      if (format === "sealed" && !mode.sealed) throw new HttpError(400, `${mode.name} is played round by round.`);
      if (!isBot(userId)) await requireModeOpen(db, userId, mode.id);
      const inviteeId = typeof body.inviteeId === "string" && body.inviteeId !== userId ? body.inviteeId : null;
      await requireRoomForWaitingGame(db, userId);
      const name = await displayName(db, userId);
      const visibility = inviteeId ? "private" : body.visibility === "public" ? "public" : "private";
      const shotClock =
        format === "live" && SHOT_CLOCK_OPTIONS.includes(body.shotClock as never) ? body.shotClock : null;
      for (let attempt = 0; attempt < 4; attempt++) {
        const row: Record<string, unknown> = {
          code: makeJoinCode(),
          category,
          format,
          visibility,
          host_id: userId,
          host_name: name,
        };
        if (storedMatchMode(mode.id)) row.mode = mode.id;
        if (shotClock) row.shot_clock = shotClock;
        if (inviteeId) row.invitee_id = inviteeId;
        let { data, error } = await db.from("matches").insert(row).select("id, code").single();
        // Before db/schema/04-matches.sql has run: plain matches still work.
        if (error && /mode|shot_clock|invitee_id/.test(error.message) && !storedMatchMode(mode.id) && !inviteeId) {
          delete row.shot_clock;
          ({ data, error } = await db.from("matches").insert(row).select("id, code").single());
        }
        if (error?.code === "23505") continue; // join code collision: try another
        if (error || !data) {
          if (error && /mode|shot_clock|invitee_id/.test(error.message)) {
            throw new HttpError(
              503,
              "Game modes and challenges need a quick database update first (db/schema/04-matches.sql).",
            );
          }
          throw new HttpError(500, error?.message ?? "Couldn't create the match.");
        }
        const secret = await db.from("match_secrets").insert({ match_id: data.id, seed: randomUUID() });
        if (secret.error) {
          await db.from("matches").delete().eq("id", data.id);
          throw new HttpError(500, secret.error.message);
        }
        if (inviteeId) {
          notify(
            inviteeId,
            "challenge",
            `${name} challenged you`,
            `${mode.name} · ${poolName(category)} · ${format === "live" ? "Live" : format === "sealed" ? "Sealed list" : "Async"}`,
            `/match/${data.id}`,
          );
        }
        return { id: data.id, code: data.code };
      }
      throw new HttpError(500, "Couldn't create the match. Try again.");
    }

    case "quick": {
      // Online: join the oldest open public game of this mode and pace;
      // otherwise open one. The pool is always random. Only the host needs the
      // mode open: anyone may join, and opening one (create) checks it.
      const mode = modeOf(body.mode);
      const format = body.format === "live" || LIVE_ONLY_MODES.includes(mode.id) ? "live" : "rounds";
      const since = new Date(Date.now() - (format === "live" ? LIVE_LOBBY_MS : ASYNC_LOBBY_MS)).toISOString();
      let q = db
        .from("matches")
        .select("id")
        .eq("status", "waiting")
        .eq("visibility", "public")
        .eq("format", format)
        .neq("host_id", userId)
        .gte("created_at", since)
        .order("created_at", { ascending: true })
        .limit(5);
      q = !storedMatchMode(mode.id) ? q.or("mode.is.null,mode.eq.standard") : q.eq("mode", mode.id);
      const { data: open, error: openError } = await q;
      // Before the modes migration, the mode filter errors: fall back to Standard only.
      const rows = openError ? [] : (open ?? []);
      for (const row of rows) {
        try {
          const joined = await handleMatch(db, userId, { op: "join", id: row.id as string });
          return { ...joined, joined: true };
        } catch {
          // Someone else got it first; try the next one.
        }
      }
      const created = await handleMatch(db, userId, {
        op: "create",
        category: null,
        format,
        visibility: "public",
        mode: mode.id,
        shotClock: body.shotClock,
      });
      return { ...created, joined: false };
    }

    case "hint": {
      // Mystery: spend budget to learn one thing about the player up for bid.
      // The facts go where only the buyer can read them.
      if (!isHintType(body.hint)) throw new HttpError(400, "Unknown hint.");
      const hint = body.hint;
      for (let i = 0; i < MAX_RETRIES; i++) {
        const match = await loadMatch(db, body.id);
        const side = sideOf(match, userId);
        const s = match.state;
        if (!side) throw new HttpError(403, "You're not in this match.");
        if (!isMystery(match)) throw new HttpError(400, "Hints are only in Mystery.");
        if (match.status !== "active" || !s || s.phase !== "bidding" || !s.currentPlayer)
          throw new HttpError(400, "There's no player up for bid.");
        if (side === "user" ? match.host_bid_in : match.guest_bid_in)
          throw new HttpError(400, "You've already bid on this player.");
        const cost = HINT_COSTS[hint];
        const budget = side === "user" ? s.userBudget : s.cpuBudget;
        if (budget < cost) throw new HttpError(400, `That hint costs $${cost}; you have $${budget}.`);
        const { data: row } = await db
          .from("match_hints")
          .select("revealed, spent")
          .eq("match_id", match.id)
          .eq("user_id", userId)
          .eq("turn", match.turn)
          .maybeSingle();
        const revealed = (row?.revealed ?? {}) as RevealedHints;
        const fresh = revealHint(s.currentPlayer, hint);
        if (Object.keys(fresh).every((k) => k in revealed)) return { ok: true }; // already known
        const state =
          side === "user" ? { ...s, userBudget: s.userBudget - cost } : { ...s, cpuBudget: s.cpuBudget - cost };
        if (await writeMatch(db, match, { state }, { keepClock: true })) {
          const up = await db.from("match_hints").upsert(
            {
              match_id: match.id,
              user_id: userId,
              turn: match.turn,
              revealed: { ...revealed, ...fresh },
              spent: (row?.spent ?? 0) + cost,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "match_id,user_id,turn" },
          );
          if (up.error) throw new HttpError(500, up.error.message);
          return { ok: true };
        }
      }
      throw new HttpError(409, "The match changed. Try again.");
    }

    case "decline": {
      // The challenged player turns it down; the challenger hears about it.
      const match = await loadMatch(db, body.id);
      if (match.invitee_id !== userId) throw new HttpError(403, "This challenge isn't yours to decline.");
      if (match.status !== "waiting") return { ok: true };
      if (!(await writeMatch(db, match, { status: "cancelled" })))
        throw new HttpError(409, "The challenge changed. Refresh and try again.");
      const name = await displayName(db, userId);
      notify(
        match.host_id,
        "match_complete",
        `${name} declined your challenge`,
        `${gameMode(matchMode(match)).name} · ${poolName(match.category)}`,
        FRIEND_HREF,
      );
      return { ok: true };
    }

    case "timeout": {
      // Once the clock runs out, whoever hasn't moved passes: on this player
      // in a round-by-round or live match, on everyone in a sealed one. In a
      // live match anyone can call it; in an async one, only the player who
      // is waiting (the late player can still move until then).
      // A bot or CPU seat gets its move in first, so only the late player passes.
      await playCpuSeats(db, body.id);
      for (let i = 0; i < MAX_RETRIES; i++) {
        const match = await loadMatch(db, body.id);
        const phase = match.state?.phase;
        if (
          match.status !== "active" ||
          (phase !== "bidding" && phase !== "placing" && phase !== "nominating" && phase !== "stealing")
        )
          return { ok: true };
        if (!sideOf(match, userId)) throw new HttpError(403, "You're not in this match.");
        if (!canCallTime(match, userId)) throw new HttpError(400, "The clock hasn't run out yet.");
        let patch: MatchPatch;
        if (phase === "placing") {
          patch = autoPlacePatch(match);
        } else if (phase === "stealing") {
          // Out of time on a steal: he stays with whoever won him.
          patch = autoStealPatch(match);
        } else if (phase === "bidding" && match.state?.war) {
          // Bidding War: out of time on your turn, you drop out.
          patch = warTimeoutPatch(match);
        } else if (phase === "nominating") {
          // Out of time to nominate: the best player left goes up; the bidding clock starts fresh.
          patch = autoNominatePatch(match);
        } else if (match.format === "sealed") {
          const { data: rows } = await db
            .from("match_bids")
            .select("user_id, list")
            .eq("match_id", match.id)
            .eq("turn", match.turn);
          const allPass = sealedPool(match.state!).map((p) => ({ player_id: p.id, passed: true, amount: 0 }));
          const listOf = (id: string | null) =>
            ((rows ?? []).find((r) => r.user_id === id)?.list as SealedBid[] | undefined) ?? allPass;
          patch = afterListPatch(match, listOf(match.host_id), listOf(match.guest_id));
        } else {
          const { data: bids } = await db
            .from("match_bids")
            .select("user_id, passed, amount")
            .eq("match_id", match.id)
            .eq("turn", match.turn);
          const actionOf = (id: string | null): BidAction => {
            const b = (bids ?? []).find((x) => x.user_id === id);
            return b ? (b.passed ? { passed: true } : { passed: false, amount: b.amount as number }) : { passed: true };
          };
          patch = afterBidPatch(match, actionOf(match.host_id), actionOf(match.guest_id));
        }
        // Count the miss against whoever ran out of time; enough in a row
        // and the CPU plays their seat until they come back.
        // (In Falling Price nobody grabbing is part of the game, not a miss.)
        for (const side of isFalling(match) && phase === "bidding" ? [] : sidesOwing(match)) {
          const f = seat(side);
          const misses = (match[f.misses] ?? 0) + 1;
          patch = {
            ...patch,
            [f.misses]: misses,
            ...(misses >= missesToTakeover(match.format) ? { [f.cpu]: true } : {}),
          };
        }
        if (await writeMatch(db, match, patch)) {
          await finishMatch(db, match, patch);
          await playCpuSeats(db, match.id);
          return { ok: true };
        }
      }
      return { ok: true };
    }

    case "join": {
      const joinerName = await displayName(db, userId);
      for (let i = 0; i < MAX_RETRIES; i++) {
        const match = await loadMatch(db, body.id);
        if (match.guest_id === userId) return { id: match.id };
        const patch = joinPatch(match, userId, joinerName);
        if (await writeMatch(db, match, patch)) {
          // Notify the host that someone joined
          notify(
            match.host_id,
            "match_invite",
            `${joinerName} joined your match`,
            categoryName(match.category),
            `/match/${match.id}`,
          );
          return { id: match.id };
        }
      }
      throw new HttpError(409, "Someone else just joined this match.");
    }

    case "nominate": {
      const first = await loadMatch(db, body.id);
      // Snake Draft, You Cut I Choose, Pick Auction's picks, Franchise Tag's tags: the nomination is the whole move, with no bid.
      if (first.state?.snake || first.state?.cut || first.state?.pick || (first.state && tagging(first.state)))
        return snakePick(db, first, userId, Number(body.playerId));
      // Nomination: put a player up for bid and bid on them, in one move.
      const action: BidAction = body.passed ? { passed: true } : { passed: false, amount: bidAmountOf(body.amount) };
      let turn = 0;
      let done = false;
      for (let i = 0; i < MAX_RETRIES && !done; i++) {
        const match = await loadMatch(db, body.id);
        const patch = nominatePatch(match, userId, Number(body.playerId));
        validateBid({ ...match, state: patch.state! }, userId, action);
        turn = match.turn;
        done = await writeMatch(db, match, patch);
      }
      if (!done) throw new HttpError(409, "The match changed. Try again.");
      const ins = await db.from("match_bids").insert({
        match_id: body.id,
        turn,
        user_id: userId,
        passed: action.passed,
        amount: action.passed ? 0 : action.amount,
      });
      if (ins.error && ins.error.code !== "23505") throw new HttpError(500, ins.error.message);
      const match = await loadMatch(db, body.id);
      if (match.format !== "live") {
        const opponentId = userId === match.host_id ? match.guest_id : match.host_id;
        const opponentCpu = userId === match.host_id ? match.guest_cpu : match.host_cpu;
        const myName = (userId === match.host_id ? match.host_name : match.guest_name) ?? "Your opponent";
        if (opponentId && !opponentCpu)
          notify(
            opponentId,
            "your_turn",
            `${myName} nominated a player`,
            "It's your turn to bid",
            `/match/${match.id}`,
          );
      }
      await backInControl(db, body.id, userId);
      await resolveBids(db, body.id, turn);
      await playCpuSeats(db, body.id);
      return { ok: true };
    }

    case "bid": {
      const action: BidAction = body.passed ? { passed: true } : { passed: false, amount: bidAmountOf(body.amount) };
      const match = await loadMatch(db, body.id);
      if (isFalling(match)) throw new HttpError(400, "In Falling Price you grab on the clock.");
      if (isWar(match)) throw new HttpError(400, "In Bidding War you raise or drop out on your turn.");
      validateBid(match, userId, action);
      const turn = match.turn;
      const ins = await db.from("match_bids").insert({
        match_id: match.id,
        turn,
        user_id: userId,
        passed: action.passed,
        amount: action.passed ? 0 : action.amount,
      });
      if (ins.error?.code === "23505") {
        await backInControl(db, match.id, userId);
        throw new HttpError(
          409,
          "You've already bid this round (or the CPU did for you). You're back in control from the next one.",
        );
      }
      if (ins.error) throw new HttpError(500, ins.error.message);

      // Notify the opponent it's their turn (fire-and-forget, async only)
      if (match.format !== "live") {
        const opponentId = userId === match.host_id ? match.guest_id : match.host_id;
        const myName =
          userId === match.host_id ? (match.host_name ?? "Your opponent") : (match.guest_name ?? "Your opponent");
        if (opponentId && !(userId === match.host_id ? match.guest_cpu : match.host_cpu)) {
          void notifyTurn(opponentId, myName, match.id, match.category ?? "unknown").catch(() => {});
          notify(opponentId, "your_turn", `${myName} made a move`, "It's your turn", `/match/${match.id}`);
        }
      }

      await backInControl(db, match.id, userId);
      await resolveBids(db, match.id, turn);
      await playCpuSeats(db, match.id);
      return { ok: true };
    }

    case "grab": {
      // Falling Price: take the player up at the price on the server's clock. The first grab
      // wins: it passes for the other side, so a grab that comes second finds its own seat taken.
      const match = await loadMatch(db, body.id);
      if (!isFalling(match)) throw new HttpError(400, "Only Falling Price has a clock to grab on.");
      const side = sideOf(match, userId);
      if (!side) throw new HttpError(403, "You're not in this match.");
      if (!Number.isInteger(body.turn)) throw new HttpError(400, "Say which player you're grabbing (the turn).");
      // A grab for a player who's already gone (the other side was first) mustn't take the next one.
      if (body.turn !== match.turn) throw new HttpError(409, "Too late: they grabbed him first.");
      const s = match.state;
      if (match.status !== "active" || !s || s.phase !== "bidding" || !s.currentPlayer || !match.round_deadline)
        throw new HttpError(400, "Nobody's up right now.");
      const start = fallingOpenPrice(s.userBudget, s.cpuBudget);
      const upSince = new Date(match.round_deadline).getTime() - fallingRoundMs(start);
      const price = fallingPriceAt(Date.now() - upSince, start);
      const budget = side === "user" ? s.userBudget : s.cpuBudget;
      if (price > budget) throw new HttpError(400, `He's at $${price} and you have $${budget}: wait for it.`);
      const turn = match.turn;
      const mine = await db
        .from("match_bids")
        .insert({ match_id: match.id, turn, user_id: userId, passed: false, amount: price });
      if (mine.error?.code === "23505") throw new HttpError(409, "Too late: they grabbed him first.");
      if (mine.error) throw new HttpError(500, mine.error.message);
      const otherId = side === "user" ? match.guest_id : match.host_id;
      const theirs = await db
        .from("match_bids")
        .insert({ match_id: match.id, turn, user_id: otherId, passed: true, amount: 0 });
      if (theirs.error && theirs.error.code !== "23505") throw new HttpError(500, theirs.error.message);
      await backInControl(db, match.id, userId);
      await resolveBids(db, match.id, turn);
      await playCpuSeats(db, match.id);
      return { ok: true, price };
    }

    case "list": {
      const match = await loadMatch(db, body.id);
      const { list } = validateList(match, userId, body.bids);
      const turn = match.turn;
      const ins = await db.from("match_bids").insert({
        match_id: match.id,
        turn,
        user_id: userId,
        passed: false,
        amount: 0,
        list,
      });
      if (ins.error?.code === "23505")
        throw new HttpError(409, "You've already submitted your list (or the CPU did for you).");
      if (ins.error) throw new HttpError(500, ins.error.message);

      await backInControl(db, match.id, userId);
      await resolveLists(db, match.id, turn);
      return { ok: true };
    }

    case "place": {
      for (let i = 0; i < MAX_RETRIES; i++) {
        const match = await loadMatch(db, body.id);
        const side = sideOf(match, userId);
        const f = side ? seat(side) : null;
        const patch: MatchPatch = {
          ...placePatch(match, userId, Number(body.slot)),
          ...(f ? { [f.cpu]: false, [f.misses]: 0 } : {}),
        };
        if (await writeMatch(db, match, patch)) {
          await finishMatch(db, match, patch);
          await playCpuSeats(db, match.id);
          return { ok: true };
        }
      }
      throw new HttpError(409, "The match changed. Refresh and try again.");
    }

    case "raise":
    case "drop": {
      // Bidding War: your turn in the auction, raise $1 or drop out. A raise for a price that's
      // already moved (the clock or the other side got there first) is refused, not applied twice.
      if (body.price !== undefined && !Number.isInteger(body.price))
        throw new HttpError(400, "Say which price you're answering.");
      for (let i = 0; i < MAX_RETRIES; i++) {
        const match = await loadMatch(db, body.id);
        if (body.price !== undefined && match.state?.war && match.state.war.price !== body.price)
          throw new HttpError(409, "The price moved: look again.");
        const side = sideOf(match, userId);
        const f = side ? seat(side) : null;
        const patch: MatchPatch = {
          ...warPatch(match, userId, body.op === "raise"),
          ...(f ? { [f.cpu]: false, [f.misses]: 0 } : {}),
        };
        if (await writeMatch(db, match, patch)) {
          await finishMatch(db, match, patch);
          await playCpuSeats(db, match.id);
          return { ok: true };
        }
      }
      throw new HttpError(409, "The match changed. Refresh and try again.");
    }

    case "steal": {
      if (typeof body.take !== "boolean") throw new HttpError(400, "Say whether to steal him.");
      for (let i = 0; i < MAX_RETRIES; i++) {
        const match = await loadMatch(db, body.id);
        const side = sideOf(match, userId);
        const f = side ? seat(side) : null;
        const patch: MatchPatch = {
          ...stealPatch(match, userId, body.take),
          ...(f ? { [f.cpu]: false, [f.misses]: 0 } : {}),
        };
        if (await writeMatch(db, match, patch)) {
          await finishMatch(db, match, patch);
          await playCpuSeats(db, match.id);
          return { ok: true };
        }
      }
      throw new HttpError(409, "The match changed. Refresh and try again.");
    }

    case "forfeit": {
      const match = await loadMatch(db, body.id);
      if (!canClaimForfeit(match, userId))
        throw new HttpError(400, "You can claim a win only after 72 hours with no move from your opponent.");
      const claimerIsHost = sideOf(match, userId) === "user";
      if (!(await writeMatch(db, match, { status: "forfeit", winner_id: userId }))) {
        throw new HttpError(409, "The match changed. Refresh and try again.");
      }
      const ratings = await ratingsOf(db, match);
      await applyRatings(db, match, claimerIsHost, offBoardChanges(ratings, match, claimerIsHost));
      return { ok: true };
    }

    case "calloff": {
      // No rating change for anyone: the opponent is the one who went quiet.
      const match = await loadMatch(db, body.id);
      if (!canCallOff(match, userId)) {
        throw new HttpError(400, "You can call it off once your opponent has sat on their move past the clock.");
      }
      if (!(await writeMatch(db, match, { status: "cancelled" })))
        throw new HttpError(409, "The match changed. Refresh and try again.");
      return { ok: true };
    }

    case "resign": {
      // Counts as a loss, like a forfeit.
      const match = await loadMatch(db, body.id);
      const side = sideOf(match, userId);
      if (!side) throw new HttpError(403, "You're not in this match.");
      if (match.status !== "active") throw new HttpError(400, "This match isn't in progress.");
      const winnerId = side === "user" ? match.guest_id : match.host_id;
      if (!(await writeMatch(db, match, { status: "forfeit", winner_id: winnerId }))) {
        throw new HttpError(409, "The match changed. Refresh and try again.");
      }
      const ratings = await ratingsOf(db, match);
      const hostWon = side !== "user";
      await applyRatings(db, match, hostWon, offBoardChanges(ratings, match, hostWon));
      return { ok: true };
    }

    case "recap": {
      // Writes the one shared AI recap for a finished match. Either player's
      // device asks; a version-checked claim means the model is called once.
      const match = await loadMatch(db, body.id);
      if (!sideOf(match, userId)) throw new HttpError(403, "You're not in this match.");
      const series = match.series;
      if (match.status !== "done" || !series || !match.state || !match.guest_name) return { ok: true };
      const r = series.recap;
      if (r?.text || r?.failed) return { ok: true };
      if (r?.pendingSince && Date.now() - new Date(r.pendingSince).getTime() < RECAP_CLAIM_MS) return { ok: true };
      if (!process.env.ANTHROPIC_API_KEY) return { ok: true };
      const claimed: MatchRow = { ...match, series: { ...series, recap: { pendingSince: new Date().toISOString() } } };
      if (!(await writeMatch(db, match, { series: claimed.series }))) return { ok: true }; // the other device has it
      const a = recapPlayers(match.state.userRoster);
      const b = recapPlayers(match.state.cpuRoster);
      const text = await writeRecap(
        SYSTEM_HEAD_TO_HEAD,
        buildRecapPrompt({
          category: categoryName(match.category),
          // The same team strength the results page shows (the mode's own formula), not the 5-man standard one.
          a: {
            label: match.host_name,
            roster: a,
            avg: modeStrength(
              matchMode(match),
              match.state.userRoster,
              match.category,
              match.state.userBudget,
              match.state.packages,
            ),
          },
          b: {
            label: match.guest_name,
            roster: b,
            avg: modeStrength(
              matchMode(match),
              match.state.cpuRoster,
              match.category,
              match.state.cpuBudget,
              match.state.packages,
            ),
          },
          games: series.games.map((g) => ({ game: g.game, a: g.userScore, b: g.cpuScore })),
          aWins: series.userWins,
          bWins: series.cpuWins,
          ...singleGameBox(match.state, series.games),
        }),
        "match-recap",
      );
      for (let i = 0; i < MAX_RETRIES; i++) {
        const fresh = await loadMatch(db, body.id);
        if (!fresh.series) break;
        const recap = text ? { text } : { failed: true as const };
        if (await writeMatch(db, fresh, { series: { ...fresh.series, recap } })) break;
      }
      return { ok: true };
    }

    case "ready": {
      // Live only: the shot clock starts once both players have tapped Ready.
      for (let i = 0; i < MAX_RETRIES; i++) {
        const match = await loadMatch(db, body.id);
        const side = sideOf(match, userId);
        if (!side) throw new HttpError(403, "You're not in this match.");
        if (match.format !== "live" || match.status !== "active") return { ok: true };
        const patch: MatchPatch = side === "user" ? { host_ready: true } : { guest_ready: true };
        // Include the state so the clock is (re)computed once both are in.
        if (await writeMatch(db, match, { ...patch, state: match.state })) {
          // Notify the opponent that this player is ready and waiting
          const myName = await displayName(db, userId);
          const opponentId = side === "user" ? match.guest_id : match.host_id;
          if (opponentId) {
            notify(
              opponentId,
              "your_turn",
              `${myName} is ready for your live match!`,
              `${categoryName(match.category)} · Live`,
              `/match/${match.id}`,
            );
          }
          return { ok: true };
        }
      }
      throw new HttpError(409, "The match changed. Try again.");
    }

    case "bot_check": {
      // A live Online game nobody has joined in a minute gets a bot.
      const match = await loadMatch(db, body.id);
      if (match.host_id !== userId) return { joined: false };
      return { joined: await botJoinIfWaiting(db, match) };
    }

    case "cancel": {
      const match = await loadMatch(db, body.id);
      if (match.host_id !== userId || match.status !== "waiting")
        throw new HttpError(400, "Only an unjoined match can be cancelled, by its host.");
      if (!(await writeMatch(db, match, { status: "cancelled" }))) throw new HttpError(409, "Someone just joined.");
      return { ok: true };
    }

    case "leave": {
      // Leave a match before the draft has started (no bids placed yet).
      // No rating change — the match is simply cancelled.
      const match = await loadMatch(db, body.id);
      const side = sideOf(match, userId);
      if (!side) throw new HttpError(403, "You're not in this match.");
      if (match.status !== "active") throw new HttpError(400, "This match isn't active.");
      // Only allow leaving if no bids have been placed (history is empty)
      const s = match.state;
      if (s && s.history && s.history.length > 0) {
        throw new HttpError(400, "The draft has already started. Use resign instead.");
      }
      if (!(await writeMatch(db, match, { status: "cancelled" }))) {
        throw new HttpError(409, "The match changed. Refresh and try again.");
      }
      // Notify the opponent
      const myName = await displayName(db, userId);
      const opponentId = side === "user" ? match.guest_id : match.host_id;
      if (opponentId) {
        notify(opponentId, "match_complete", `${myName} left your match`, categoryName(match.category), "/");
      }
      return { ok: true };
    }

    default:
      throw new HttpError(400, "Unknown action.");
  }
}

/** Fire-and-forget email to notify a player it's their turn */
async function notifyTurn(opponentId: string, myName: string, matchId: string, category: string): Promise<void> {
  const siteUrl = siteAddress();
  await sendEmailToUser(opponentId, ({ displayName, userId }) =>
    pvpTurnEmail({
      displayName,
      opponentName: myName,
      matchId,
      matchType: "match",
      poolName: poolName(category) ?? category,
      siteUrl,
      userId,
    }),
  );
}

// ── Bots (src/domain/pvp/bots, src/server/botTick) ───────────────────────────────────

/** How long an Online game waits before a bot joins: live a minute, async longer. */
export const BOT_JOIN_LIVE_MS = 60_000;
export const BOT_JOIN_ASYNC_MS = 20 * 60_000;

/** Bots stay out of Mystery: they'd see the hidden players. */
const botCanPlay = (match: MatchRow) => !isMystery(match);

/**
 * Sits a bot in a waiting game as its guest. The bot plays its own seat
 * (guest_cpu), answering each move as soon as the other player makes one,
 * and is ready for a live clock straight away.
 */
export async function botJoinMatch(db: SupabaseClient, bot: Bot, matchId: string): Promise<boolean> {
  for (let i = 0; i < MAX_RETRIES; i++) {
    const match = await loadMatch(db, matchId);
    if (match.status !== "waiting" || match.host_id === bot.id || !botCanPlay(match)) return false;
    const patch: MatchPatch = { ...joinPatch(match, bot.id, bot.name), guest_cpu: true, guest_ready: true };
    if (await writeMatch(db, match, patch)) {
      if (!isBot(match.host_id))
        notify(
          match.host_id,
          "match_invite",
          `${bot.name} joined your match`,
          categoryName(match.category),
          `/match/${match.id}`,
        );
      return true;
    }
  }
  return false;
}

/** A public game that's waited long enough gets one of the online bots. */
export async function botJoinIfWaiting(db: SupabaseClient, match: MatchRow, now = Date.now()): Promise<boolean> {
  if (match.status !== "waiting" || match.visibility !== "public" || isBot(match.host_id) || !botCanPlay(match))
    return false;
  const waited = now - new Date(match.created_at).getTime();
  if (waited < (match.format === "live" ? BOT_JOIN_LIVE_MS : BOT_JOIN_ASYNC_MS)) return false;
  const pair = onlineBots(now);
  const bot = pair[Math.floor(Math.random() * pair.length)];
  return botJoinMatch(db, bot, match.id);
}

/** Public games waiting on someone, oldest first (for the bots to join). */
export async function waitingPublicMatches(db: SupabaseClient): Promise<MatchRow[]> {
  const { data } = await db
    .from("matches")
    .select("*")
    .eq("status", "waiting")
    .eq("visibility", "public")
    .order("created_at", { ascending: true })
    .limit(20);
  return (data ?? []) as MatchRow[];
}

/**
 * A bot opens a public game of its own, in one of the alternative modes, to
 * get play going there. It plays its seat (host_cpu) and is ready at once.
 */
export async function botOpenMatch(
  db: SupabaseClient,
  bot: Bot,
  modeId: GameModeId,
  format: "rounds" | "live",
): Promise<string | null> {
  const mode = gameMode(modeId);
  const row: Record<string, unknown> = {
    code: makeJoinCode(),
    category: pickRandomPool(mode.poolSize),
    format,
    visibility: "public",
    host_id: bot.id,
    host_name: bot.name,
    host_cpu: true,
    host_ready: true,
  };
  if (storedMatchMode(mode.id)) row.mode = mode.id;
  if (row.format === "live") row.shot_clock = 24;
  const { data, error } = await db.from("matches").insert(row).select("id").single();
  if (error || !data) return null;
  const secret = await db.from("match_secrets").insert({ match_id: data.id, seed: randomUUID() });
  if (secret.error) {
    await db.from("matches").delete().eq("id", data.id);
    return null;
  }
  return data.id as string;
}

/** Games a bot opened that nobody joined close when it goes offline. */
export async function closeBotMatch(db: SupabaseClient, matchId: string): Promise<boolean> {
  const match = await loadMatch(db, matchId);
  if (match.status !== "waiting" || !isBot(match.host_id)) return false;
  return writeMatch(db, match, { status: "cancelled" });
}

/**
 * Keeps a game with a bot in it moving: the bot makes any move it owes once
 * its thinking time is up, and calls time once the other player's clock is
 * out, as a waiting player would.
 */
export async function botNudge(db: SupabaseClient, matchId: string): Promise<void> {
  // The match as the seats last read it, when nothing moved since; read again only if something did.
  const match = (await playCpuSeats(db, matchId)) ?? (await loadMatch(db, matchId));
  const botId = isBot(match.host_id) ? match.host_id : isBot(match.guest_id) ? (match.guest_id as string) : null;
  // Two bots never call time on each other: their seats just move on the next pass.
  if (!botId || botVsBot(match) || !canCallTime(match, botId)) return;
  await handleMatch(db, botId, { op: "timeout", id: matchId }).catch(() => {});
}
