import { getCategoryPool, shuffle } from "./categories";
import { bestSlotForPosition } from "./draft";
import { simulateSeries, teamStrength, type SeriesResult } from "./simulation";
import { ROSTER_SIZE, STARTING_BUDGET, type CategoryId, type Player, type Roster } from "./types";

/**
 * Group draft: 3-8 GMs, one shared pool of (players x 5), played from
 * sealed lists or one player at a time.
 *
 * Players come up in pool order. Everyone with an open roster slot is in on
 * each one; the highest bid wins and pays it. A tie at the top goes to the
 * tied GM highest on the waiver priority list, who then drops to the bottom
 * of it. If everyone passes, the player goes to the back once; if everyone
 * passes again, the GM at the top of the priority list gets them for $0 (and
 * drops to the bottom). Once only one GM still has open slots, the rest of
 * the pool is theirs for free. A bid you can no longer afford when its player
 * comes up is dropped; a GM with $0 left bids $0 on everything.
 *
 * Afterwards the teams are seeded by team rating into a playoff bracket (4
 * or 8 spots; top seeds get any byes) and every round is a 7-game series.
 *
 * All randomness (pool, starting priority, slot ties, games) goes through
 * rng.ts, so the server reproduces a match exactly from its seed. Must be
 * called with the match seed set (see pvpEngine withSeed).
 */

export const GROUP_MIN = 3;
export const GROUP_MAX = 8;

export interface GroupSeat {
  userId: string;
  name: string;
  budget: number;
  roster: Roster;
}

export interface GroupLine {
  player_id: number;
  passed: boolean;
  amount: number;
}

export interface GroupBid {
  seat: number;
  passed: boolean;
  amount: number;
  /** Listed but unaffordable when the player came up. */
  dropped?: number;
  /** Round by round: their clock ran out, so they passed. */
  timedOut?: true;
}

export interface GroupHistoryEntry {
  round: number;
  player: Player;
  bids: GroupBid[];
  winner: number | null;
  amountPaid: number;
  /** "bid": won outright · "priority": tie or repeat pass settled by priority ·
   *  "requeued": everyone passed, back of the line · "free": leftover transfer */
  how: "bid" | "priority" | "requeued" | "free";
}

export interface GroupState {
  category: CategoryId;
  /** The pool in the order it comes up; lists are written against this. */
  pool: Player[];
  seats: GroupSeat[];
  /** Seat indexes, top of the waiver priority list first. */
  priority: number[];
  history: GroupHistoryEntry[];
  done: boolean;
  /** Round by round only: players still to come up, current one first. */
  queue?: Player[];
  /** Round by round only: player ids everyone has passed on once already. */
  passedOnce?: number[];
}

export interface BracketSeries {
  /** Higher seed (home court), as a seat index. */
  a: number;
  /** Lower seed, or null for a bye. */
  b: number | null;
  /** From a's side: "user" = a. Null for a bye. */
  series: SeriesResult | null;
  winner: number;
}

export interface GroupResults {
  /** Seat indexes by seed: seeds[0] is the #1 seed. */
  seeds: number[];
  teamRatings: number[];
  rounds: BracketSeries[][];
  champion: number;
  /** Finishing place per seat: 1 = champion, 2 = runner-up, 3 = semifinal loss, 5 = quarterfinal loss. */
  place: number[];
}

const POSITIONS = ["PG", "SG", "SF", "PF", "C"] as const;

/** Largest group a game type can host (5 players each). */
export function maxGroupSize(category: CategoryId, players: Player[]): number {
  return Math.min(GROUP_MAX, Math.floor(getCategoryPool(category, players).length / ROSTER_SIZE));
}

/** Draws players x 5 with positions as even as the category allows. */
export function drawGroupPool(category: CategoryId, players: Player[], seats: number): Player[] {
  const size = seats * ROSTER_SIZE;
  const pool = getCategoryPool(category, players);
  if (pool.length < size) throw new Error(`Not enough players in this game type for ${seats} GMs.`);
  const byPos = Object.fromEntries(POSITIONS.map((p) => [p, shuffle(pool.filter((x) => x.positions[0] === p))]));
  const picked: Player[] = [];
  for (const pos of POSITIONS) picked.push(...byPos[pos].splice(0, seats));
  const leftovers = shuffle(POSITIONS.flatMap((pos) => byPos[pos]));
  for (const p of leftovers) {
    if (picked.length >= size) break;
    picked.push(p);
  }
  return shuffle(picked).slice(0, size);
}

export function createGroupDraft(
  category: CategoryId,
  players: Player[],
  members: { userId: string; name: string }[]
): GroupState {
  const pool = drawGroupPool(category, players, members.length);
  return {
    category,
    pool,
    seats: members.map((m) => ({ ...m, budget: STARTING_BUDGET, roster: Array(ROSTER_SIZE).fill(null) })),
    priority: shuffle(
      members.map((_, i) => i),
      "priority"
    ),
    history: [],
    done: false,
  };
}

const openSlots = (r: Roster) => r.filter((s) => s === null).length;

function place(seat: GroupSeat, player: Player, paid: number): GroupSeat {
  const roster = [...seat.roster];
  roster[bestSlotForPosition(player.positions, roster)] = { player, paid, userBid: paid, cpuBid: 0 };
  return { ...seat, roster, budget: seat.budget - paid };
}

// ---------------------------------------------------------------------------
// One player at a time. Sealed lists and round-by-round play share these
// steps, so a tie, a double pass or a free transfer works the same either way.
// ---------------------------------------------------------------------------

interface Ctx {
  seats: GroupSeat[];
  priority: number[];
  queue: Player[];
  passedOnce: Set<number>;
  history: GroupHistoryEntry[];
}

/** What a seat does on the player up now, given what it has left. */
type BidFor = (seat: number, player: Player, budget: number) => GroupBid;

const activeSeats = (ctx: Pick<Ctx, "seats">) => ctx.seats.map((_, i) => i).filter((i) => openSlots(ctx.seats[i].roster) > 0);

function log(ctx: Ctx, e: Omit<GroupHistoryEntry, "round">) {
  ctx.history.push({ ...e, round: ctx.history.length + 1 });
}

function dropToBottom(ctx: Ctx, seat: number) {
  ctx.priority = [...ctx.priority.filter((s) => s !== seat), seat];
}

/**
 * Hands out whatever needs no bidding. Returns true when the draft is over:
 * the pool is empty, every roster is full, or only one GM still needed
 * players (they get the rest of the pool free).
 */
function settleFree(ctx: Ctx): boolean {
  const active = activeSeats(ctx);
  if (active.length === 0 || ctx.queue.length === 0) return true;
  if (active.length > 1) return false;
  const seat = active[0];
  while (ctx.queue.length > 0 && openSlots(ctx.seats[seat].roster) > 0) {
    const player = ctx.queue.shift() as Player;
    ctx.seats[seat] = place(ctx.seats[seat], player, 0);
    log(ctx, { player, bids: [], winner: seat, amountPaid: 0, how: "free" });
  }
  return true;
}

/** Resolves the player at the head of the queue among the GMs still drafting. */
function bidOnce(ctx: Ctx, bidFor: BidFor) {
  const active = activeSeats(ctx);
  const player = ctx.queue.shift() as Player;
  const bids: GroupBid[] = active.map((seat) => {
    const budget = ctx.seats[seat].budget;
    // A GM with $0 left bids $0 on everything: they can't choose anything else.
    if (budget <= 0) return { seat, passed: false, amount: 0 };
    return bidFor(seat, player, budget);
  });
  const live = bids.filter((b) => !b.passed);

  if (live.length === 0) {
    if (!ctx.passedOnce.has(player.id)) {
      ctx.passedOnce.add(player.id);
      ctx.queue.push(player);
      log(ctx, { player, bids, winner: null, amountPaid: 0, how: "requeued" });
      return;
    }
    const seat = ctx.priority.find((s) => active.includes(s)) as number;
    ctx.seats[seat] = place(ctx.seats[seat], player, 0);
    dropToBottom(ctx, seat);
    log(ctx, { player, bids, winner: seat, amountPaid: 0, how: "priority" });
    return;
  }

  const top = Math.max(...live.map((b) => b.amount));
  const tied = live.filter((b) => b.amount === top).map((b) => b.seat);
  const winner = tied.length === 1 ? tied[0] : (ctx.priority.find((s) => tied.includes(s)) as number);
  ctx.seats[winner] = place(ctx.seats[winner], player, top);
  if (tied.length > 1) dropToBottom(ctx, winner);
  log(ctx, { player, bids, winner, amountPaid: top, how: tied.length > 1 ? "priority" : "bid" });
}

function ctxOf(state: GroupState, queue: Player[], passedOnce: number[]): Ctx {
  return {
    seats: state.seats.map((s) => ({ ...s, roster: [...s.roster] })),
    priority: [...state.priority],
    queue: [...queue],
    passedOnce: new Set(passedOnce),
    history: [...state.history],
  };
}

/** Plays the whole group draft from everyone's sealed list (by seat). */
export function resolveGroupDraft(state: GroupState, lists: GroupLine[][]): GroupState {
  const ctx = ctxOf({ ...state, history: [] }, state.pool, []);
  const fromList: BidFor = (seat, player, budget) => {
    const line = lists[seat]?.find((l) => l.player_id === player.id);
    if (!line || line.passed) return { seat, passed: true, amount: 0 };
    if (line.amount > budget) return { seat, passed: true, amount: 0, dropped: line.amount };
    return { seat, passed: false, amount: Math.max(0, Math.round(line.amount)) };
  };
  for (let guard = 0; guard < 500 && !settleFree(ctx); guard++) bidOnce(ctx, fromList);
  return { ...state, seats: ctx.seats, priority: ctx.priority, history: ctx.history, done: true };
}

// ---------------------------------------------------------------------------
// Round by round (async with a daily clock, or live with a shot clock)
// ---------------------------------------------------------------------------

/** One GM's move on the player up now. */
export interface GroupAction {
  passed: boolean;
  amount: number;
}

/** The player up for bids right now, in a round-by-round draft. */
export function groupCurrentPlayer(state: GroupState): Player | null {
  return state.done ? null : (state.queue?.[0] ?? null);
}

/** Seats bidding on the current player (open roster spot). */
export function groupBidders(state: GroupState): number[] {
  return state.done ? [] : activeSeats(state);
}

/** Seats that owe a bid on the current player: still drafting and not broke. */
export function groupOwing(state: GroupState): number[] {
  return groupBidders(state).filter((seat) => state.seats[seat].budget > 0);
}

/** Rounds nobody can act in (every bidder is broke) play themselves at $0. */
function finishRound(state: GroupState, ctx: Ctx): GroupState {
  let done = settleFree(ctx);
  for (let guard = 0; guard < 100 && !done && activeSeats(ctx).every((s) => ctx.seats[s].budget <= 0); guard++) {
    bidOnce(ctx, (seat) => ({ seat, passed: false, amount: 0 }));
    done = settleFree(ctx);
  }
  return {
    ...state,
    seats: ctx.seats,
    priority: ctx.priority,
    history: ctx.history,
    queue: done ? [] : ctx.queue,
    passedOnce: Array.from(ctx.passedOnce),
    done,
  };
}

/** Sets a fresh draft up to be played one player at a time. */
export function startGroupRounds(state: GroupState): GroupState {
  return finishRound(state, ctxOf(state, state.pool, []));
}

/**
 * Resolves the current player from everyone's bids (by seat). A GM with no
 * bid in, because their clock ran out, passes.
 */
export function resolveGroupRound(state: GroupState, actions: Record<number, GroupAction | undefined>): GroupState {
  if (state.done || !state.queue?.length) throw new Error("This draft isn't taking bids.");
  const ctx = ctxOf(state, state.queue, state.passedOnce ?? []);
  bidOnce(ctx, (seat, _player, budget) => {
    const a = actions[seat];
    if (!a) return { seat, passed: true, amount: 0, timedOut: true };
    if (a.passed) return { seat, passed: true, amount: 0 };
    return { seat, passed: false, amount: Math.min(budget, Math.max(0, Math.round(a.amount))) };
  });
  return finishRound(state, ctx);
}

/**
 * Seeds the finished teams and plays the bracket. The bracket has 4 spots for
 * up to 4 GMs and 8 for more; seeds without an opponent get a bye.
 */
export function playBracket(state: GroupState): GroupResults {
  const ratings = state.seats.map((s) => Number(teamStrength(s.roster).toFixed(2)));
  // Better team rating seeds higher; equal ratings fall back to priority order.
  const seeds = state.seats
    .map((_, i) => i)
    .sort((x, y) => ratings[y] - ratings[x] || state.priority.indexOf(x) - state.priority.indexOf(y));

  const size = seeds.length <= 4 ? 4 : 8;
  // Standard bracket order so #1 and #2 can only meet in the final.
  const order = size === 4 ? [1, 4, 2, 3] : [1, 8, 4, 5, 2, 7, 3, 6];
  let slots: (number | null)[] = order.map((seed) => (seed <= seeds.length ? seeds[seed - 1] : null));
  const seedOf = (seat: number) => seeds.indexOf(seat);
  const place = state.seats.map(() => 0);
  const rounds: BracketSeries[][] = [];

  while (slots.length > 1) {
    const round: BracketSeries[] = [];
    const next: (number | null)[] = [];
    for (let i = 0; i < slots.length; i += 2) {
      const [x, y] = [slots[i], slots[i + 1]];
      if (x === null && y === null) {
        next.push(null);
        continue;
      }
      if (x === null || y === null) {
        const through = (x ?? y) as number;
        round.push({ a: through, b: null, series: null, winner: through });
        next.push(through);
        continue;
      }
      const [a, b] = seedOf(x) < seedOf(y) ? [x, y] : [y, x];
      const series = simulateSeries(state.seats[a].roster, state.seats[b].roster);
      const winner = series.winner === "user" ? a : b;
      const loser = winner === a ? b : a;
      // Places by the round you went out in: final loser 2nd, semis 3rd, quarters 5th.
      place[loser] = slots.length / 2 + 1;
      round.push({ a, b, series, winner });
      next.push(winner);
    }
    rounds.push(round);
    slots = next;
  }
  const champion = slots[0] as number;
  place[champion] = 1;
  return { seeds, teamRatings: ratings, rounds, champion, place };
}

/** One rating change per seat: every series played is an Elo game between its two GMs. */
export function groupRatingChanges(results: GroupResults, ratingOf: (seat: number) => number, k = 24): number[] {
  const out = results.place.map(() => 0);
  for (const round of results.rounds) {
    for (const s of round) {
      if (s.b === null) continue;
      const ra = ratingOf(s.a);
      const rb = ratingOf(s.b);
      const expectedA = 1 / (1 + Math.pow(10, (rb - ra) / 400));
      const scoreA = s.winner === s.a ? 1 : 0;
      const delta = Math.round(k * (scoreA - expectedA));
      out[s.a] += delta;
      out[s.b] -= delta;
    }
  }
  return out;
}

/** Validates one GM's list against the pool, returning it in pool order. */
export function validateGroupList(state: GroupState, list: unknown): GroupLine[] {
  if (!Array.isArray(list)) throw new Error("Bad list.");
  const byId = new Map<number, GroupLine>();
  for (const raw of list as Record<string, unknown>[]) {
    const id = Number(raw?.player_id);
    const passed = raw?.passed === true;
    const amount = passed ? 0 : Number(raw?.amount);
    if (!state.pool.some((p) => p.id === id)) throw new Error("Your list has a player who isn't in this pool.");
    if (byId.has(id)) throw new Error("Your list has a player twice.");
    if (!passed && (!Number.isInteger(amount) || amount < 0 || amount > STARTING_BUDGET)) {
      throw new Error(`Each bid must be a whole number from $0 to $${STARTING_BUDGET}.`);
    }
    byId.set(id, { player_id: id, passed, amount });
  }
  if (byId.size !== state.pool.length) throw new Error("Bid or pass on every player in the pool.");
  return state.pool.map((p) => byId.get(p.id) as GroupLine);
}

/** A list that passes on everyone: used for a GM who never submitted. */
export function allPassList(state: GroupState): GroupLine[] {
  return state.pool.map((p) => ({ player_id: p.id, passed: true, amount: 0 }));
}
