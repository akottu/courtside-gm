import { shuffle } from "@/domain/players/categories";
import { getPool } from "@/domain/players/pools";
import { bestSlotForPosition, openSlotIndexes, optimalOpenSlots, reoptimizeRoster } from "@/domain/draft/draft";
import { simulateSeries, teamStrength, type SeriesResult } from "@/domain/simulation/simulation";
import { chemistryBoost } from "@/domain/draft/chemistry";
import {
  ROSTER_SIZE,
  STARTING_BUDGET,
  type CategoryId,
  type Player,
  type Roster,
  type RosterEntry,
} from "@/domain/types";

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
 * Read the Room (`rule: "median"`) changes who wins: the median of the bids
 * made (the lower middle one on an even count), paying that bid; a tie there
 * goes to whoever has the most money left, then the priority list. A GM with
 * $0 left sits out: their forced $0 would drag the middle down and hand them
 * players for nothing. They fill their roster from the free leftovers.
 *
 * Afterwards the teams are seeded by team rating into a playoff bracket (4
 * or 8 spots; top seeds get any byes) and every round is a 7-game series.
 *
 * All randomness (pool, starting priority, slot ties, games) goes through
 * rng.ts, so the server reproduces a match exactly from its seed. Must be
 * called with the match seed set (see pvpEngine withSeed).
 */

export const GROUP_MIN = 2;
/** Read the Room needs at least this many GMs: with two, the median is just the lower bid. */
export const ROOM_MIN = 3;
export const GROUP_MAX = 8;

/**
 * Online group lobbies (Playoff Run, Gauntlet): there's always one open per
 * mode; it starts the moment its seats fill, and the next player to come
 * along opens a new one. Playoff Runs online use sealed lists, with a week
 * to get yours in; Gauntlet runs get a week too.
 */
export const ONLINE_GROUP_SIZE = 8;
export const ONLINE_LIST_HOURS = 168;

export interface GroupSeat {
  userId: string;
  name: string;
  budget: number;
  roster: Roster;
  /**
   * Round by round only: players this GM has won but not slotted yet, oldest
   * first. The draft doesn't wait on them; the GM places them before their
   * next bid, and anything left at the end goes to its best slot.
   */
  pending?: RosterEntry[];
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
  /** Read the Room: out of money, so they sat this one out. */
  broke?: true;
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
  /** Read the Room: the median bid wins, not the highest (bidOnce). */
  rule?: "median";
  /**
   * Tag Team (src/domain/pvp/tagTeam): each seat's team. Teammates share one
   * roster (every seat on a team holds the same copy), bid from their own
   * share of the team's money, and the team's bid is the total of theirs.
   */
  teams?: number[];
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
  /** Sealed List and Read the Room play a round robin (src/domain/pvp/groupRoundRobin): every series is
   *  here and `table` is its standings. `rounds` is empty, or for Sealed List with four or more GMs the
   *  top four's playoffs (semifinals, final), which decide the top four places. */
  games?: BracketSeries[];
  table?: RoundRobinRow[];
}

/** One GM's line in a round robin's standings. */
export interface RoundRobinRow {
  seat: number;
  wins: number;
  losses: number;
  /** Points scored minus allowed, over every game of every series. */
  pointDiff: number;
}

const POSITIONS = ["PG", "SG", "SF", "PF", "C"] as const;

/** Draws players x 5 with positions as even as the category allows. */
export function drawGroupPool(category: CategoryId | string, _players: Player[], seats: number): Player[] {
  const size = seats * ROSTER_SIZE;
  const pool = getPool(category);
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
  members: { userId: string; name: string }[],
  rule?: "median",
): GroupState {
  const pool = drawGroupPool(category, players, members.length);
  return {
    ...(rule ? { rule } : {}),
    category,
    pool,
    seats: members.map((m) => ({ ...m, budget: STARTING_BUDGET, roster: Array(ROSTER_SIZE).fill(null) })),
    priority: shuffle(
      members.map((_, i) => i),
      "priority",
    ),
    history: [],
    done: false,
  };
}

const openSlots = (r: Roster) => r.filter((s) => s === null).length;
/** Roster spots a GM still needs to fill: open slots minus players waiting to be placed. */
const seatOpen = (seat: GroupSeat) => openSlots(seat.roster) - (seat.pending?.length ?? 0);

const entryOf = (player: Player, paid: number): RosterEntry => ({ player, paid, userBid: paid, cpuBid: 0 });

function place(seat: GroupSeat, player: Player, paid: number): GroupSeat {
  const roster = [...seat.roster];
  roster[bestSlotForPosition(player.positions, roster)] = entryOf(player, paid);
  return { ...seat, roster, budget: seat.budget - paid };
}

/**
 * The slots a player may go in, the same rule as the CPU game: every
 * zero-penalty open slot, or every open slot (penalties shown) if none fits.
 */
function optionsFor(player: Player, roster: Roster): number[] {
  const open = openSlotIndexes(roster);
  if (open.length <= 1) return open;
  const optimal = optimalOpenSlots(player.positions, roster);
  return optimal.length >= 1 ? optimal : open;
}

/** Auto-places all pending players into their best available slot. */
function placeObvious(seat: GroupSeat): GroupSeat {
  let s = seat;
  while (s.pending?.length) {
    const [first, ...rest] = s.pending;
    const roster = [...s.roster];
    roster[bestSlotForPosition(first.player.positions, roster)] = first;
    s = { ...s, roster, pending: rest };
  }
  return s;
}

/** End of the draft: whatever is still unplaced goes to its best slot. */
function placeAllPending(seat: GroupSeat): GroupSeat {
  let s = seat;
  while (s.pending?.length) {
    const [first, ...rest] = s.pending;
    const roster = [...s.roster];
    roster[bestSlotForPosition(first.player.positions, roster)] = first;
    s = { ...s, roster, pending: rest };
  }
  return s;
}

// ---------------------------------------------------------------------------
// One player at a time. Sealed lists and round-by-round play share these
// steps, so a tie, a double pass or a free transfer works the same either way.
// ---------------------------------------------------------------------------

interface Ctx {
  /** Round by round: winners place players themselves, later. */
  defer: boolean;
  /** Read the Room: the median bid wins. */
  median: boolean;
  /** Tag Team: each seat's team. */
  teams?: number[];
  seats: GroupSeat[];
  priority: number[];
  queue: Player[];
  passedOnce: Set<number>;
  history: GroupHistoryEntry[];
}

/** What a seat does on the player up now, given what it has left. */
type BidFor = (seat: number, player: Player, budget: number) => GroupBid;

const activeSeats = (ctx: Pick<Ctx, "seats">) => ctx.seats.map((_, i) => i).filter((i) => seatOpen(ctx.seats[i]) > 0);

/** Gives a won player to a seat: straight into a slot (sealed), or to their to-place list. */
function award(ctx: Ctx, seat: number, player: Player, paid: number) {
  if (!ctx.defer) {
    ctx.seats[seat] = place(ctx.seats[seat], player, paid);
    return;
  }
  const s = ctx.seats[seat];
  ctx.seats[seat] = placeObvious({
    ...s,
    budget: s.budget - paid,
    pending: [...(s.pending ?? []), entryOf(player, paid)],
  });
}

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
  if (ctx.teams) {
    // Tag Team: once only one team still has room, the rest of the pool is theirs for free.
    const teams = new Set(active.map((seat) => ctx.teams![seat]));
    if (teams.size > 1) return false;
    const team = Array.from(teams)[0];
    while (ctx.queue.length > 0 && seatOpen(ctx.seats[active[0]]) > 0) {
      const player = ctx.queue.shift() as Player;
      awardTeam(ctx, team, player, []);
      log(ctx, { player, bids: [], winner: active[0], amountPaid: 0, how: "free" });
    }
    return true;
  }
  if (active.length > 1) return false;
  const seat = active[0];
  while (ctx.queue.length > 0 && seatOpen(ctx.seats[seat]) > 0) {
    const player = ctx.queue.shift() as Player;
    award(ctx, seat, player, 0);
    log(ctx, { player, bids: [], winner: seat, amountPaid: 0, how: "free" });
  }
  return true;
}

/**
 * Tag Team: puts a won player in the team's roster (every teammate holds the
 * same copy) and takes each teammate's own bid out of their own money.
 */
function awardTeam(ctx: Ctx, team: number, player: Player, bids: GroupBid[]) {
  const seats = ctx.seats.map((_, i) => i).filter((i) => ctx.teams![i] === team);
  const paid = (seat: number) => {
    const b = bids.find((x) => x.seat === seat);
    return b && !b.passed ? b.amount : 0;
  };
  const roster = [...ctx.seats[seats[0]].roster];
  roster[bestSlotForPosition(player.positions, roster)] = entryOf(
    player,
    seats.reduce((sum, seat) => sum + paid(seat), 0),
  );
  for (const seat of seats)
    ctx.seats[seat] = { ...ctx.seats[seat], roster: [...roster], budget: ctx.seats[seat].budget - paid(seat) };
}

/** Tag Team: each team's bid is the total of its GMs' bids; the higher total wins (ties to the priority list). */
function teamBidOnce(ctx: Ctx, bidFor: BidFor) {
  const teams = ctx.teams!;
  const active = activeSeats(ctx);
  const player = ctx.queue.shift() as Player;
  const bids: GroupBid[] = active.map((seat) => {
    const budget = ctx.seats[seat].budget;
    if (budget <= 0) return { seat, passed: false, amount: 0 };
    return bidFor(seat, player, budget);
  });
  const totals = new Map<number, number>();
  for (const b of bids) if (!b.passed) totals.set(teams[b.seat], (totals.get(teams[b.seat]) ?? 0) + b.amount);
  if (totals.size === 0) {
    if (!ctx.passedOnce.has(player.id)) {
      ctx.passedOnce.add(player.id);
      ctx.queue.push(player);
      log(ctx, { player, bids, winner: null, amountPaid: 0, how: "requeued" });
      return;
    }
    const seat = ctx.priority.find((s) => active.includes(s)) as number;
    awardTeam(ctx, teams[seat], player, []);
    dropToBottom(ctx, seat);
    log(ctx, { player, bids, winner: seat, amountPaid: 0, how: "priority" });
    return;
  }
  const top = Math.max(...Array.from(totals.values()));
  const tied = Array.from(totals.entries())
    .filter(([, t]) => t === top)
    .map(([team]) => team);
  const seat =
    tied.length === 1
      ? (active.find((s) => teams[s] === tied[0]) as number)
      : (ctx.priority.find((s) => active.includes(s) && tied.includes(teams[s])) as number);
  awardTeam(ctx, teams[seat], player, bids);
  if (tied.length > 1) dropToBottom(ctx, seat);
  log(ctx, { player, bids, winner: seat, amountPaid: top, how: tied.length > 1 ? "priority" : "bid" });
}

/** Resolves the player at the head of the queue among the GMs still drafting. */
function bidOnce(ctx: Ctx, bidFor: BidFor) {
  if (ctx.teams) return teamBidOnce(ctx, bidFor);
  const active = activeSeats(ctx);
  const player = ctx.queue.shift() as Player;
  // In Read the Room a GM with $0 left sits out while anyone can still pay (a $0 there would be the middle bid).
  const sitOut = ctx.median && active.some((seat) => ctx.seats[seat].budget > 0);
  const bids: GroupBid[] = active.map((seat) => {
    const budget = ctx.seats[seat].budget;
    // A GM with $0 left bids $0 on everything: they can't choose anything else.
    if (budget <= 0)
      return sitOut ? { seat, passed: true, amount: 0, broke: true } : { seat, passed: false, amount: 0 };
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
    award(ctx, seat, player, 0);
    dropToBottom(ctx, seat);
    log(ctx, { player, bids, winner: seat, amountPaid: 0, how: "priority" });
    return;
  }

  // The winning bid: the highest, or in Read the Room the median of the bids
  // made (the lower of the middle two on an even count).
  const amounts = live.map((b) => b.amount).sort((x, y) => x - y);
  const top = ctx.median ? amounts[Math.floor((amounts.length - 1) / 2)] : amounts[amounts.length - 1];
  let tied = live.filter((b) => b.amount === top).map((b) => b.seat);
  // Read the Room: a tie at the median goes to whoever has the most money left.
  if (ctx.median && tied.length > 1) {
    const most = Math.max(...tied.map((seat) => ctx.seats[seat].budget));
    tied = tied.filter((seat) => ctx.seats[seat].budget === most);
  }
  const winner = tied.length === 1 ? tied[0] : (ctx.priority.find((s) => tied.includes(s)) as number);
  award(ctx, winner, player, top);
  if (tied.length > 1) dropToBottom(ctx, winner);
  log(ctx, { player, bids, winner, amountPaid: top, how: tied.length > 1 ? "priority" : "bid" });
}

function ctxOf(state: GroupState, queue: Player[], passedOnce: number[], defer = false): Ctx {
  return {
    defer,
    median: state.rule === "median",
    ...(state.teams ? { teams: state.teams } : {}),
    seats: state.seats.map((s) => ({ ...s, roster: [...s.roster], ...(s.pending ? { pending: [...s.pending] } : {}) })),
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
  // Reoptimize all rosters for globally best positions
  const seats = ctx.seats.map((s) => ({ ...s, roster: reoptimizeRoster(s.roster) }));
  return { ...state, seats, priority: ctx.priority, history: ctx.history, done: true };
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
  if (done) ctx.seats = ctx.seats.map(placeAllPending);
  // Reoptimize all rosters for globally best positions when done
  const seats = done ? ctx.seats.map((s) => ({ ...s, roster: reoptimizeRoster(s.roster) })) : ctx.seats;
  return {
    ...state,
    seats,
    priority: ctx.priority,
    history: ctx.history,
    queue: done ? [] : ctx.queue,
    passedOnce: Array.from(ctx.passedOnce),
    done,
  };
}

/** Sets a fresh draft up to be played one player at a time. */
export function startGroupRounds(state: GroupState): GroupState {
  return finishRound(state, ctxOf(state, state.pool, [], true));
}

/**
 * Resolves the current player from everyone's bids (by seat). A GM with no
 * bid in, because their clock ran out, passes.
 */
export function resolveGroupRound(state: GroupState, actions: Record<number, GroupAction | undefined>): GroupState {
  if (state.done || !state.queue?.length) throw new Error("This draft isn't taking bids.");
  const ctx = ctxOf(state, state.queue, state.passedOnce ?? [], true);
  bidOnce(ctx, (seat, _player, budget) => {
    const a = actions[seat];
    if (!a) return { seat, passed: true, amount: 0, timedOut: true };
    if (a.passed) return { seat, passed: true, amount: 0 };
    return { seat, passed: false, amount: Math.min(budget, Math.max(0, Math.round(a.amount))) };
  });
  return finishRound(state, ctx);
}

/** Roster spots this GM still needs (open slots minus players waiting to be placed). */
export function groupOpenSlots(state: GroupState, seat: number): number {
  return seatOpen(state.seats[seat]);
}

/** The player this GM has to slot before they can bid again, if any. */
export function groupToPlace(state: GroupState, seat: number): RosterEntry | null {
  return state.seats[seat]?.pending?.[0] ?? null;
}

/** Slots this GM may put their next pending player in (empty if none pending). */
export function groupPlacementOptions(state: GroupState, seat: number): number[] {
  const entry = groupToPlace(state, seat);
  return entry ? optionsFor(entry.player, state.seats[seat].roster) : [];
}

/** Puts this GM's oldest pending player in a slot (then any obvious ones after it). */
export function placeGroupPick(state: GroupState, seat: number, slot: number): GroupState {
  const entry = groupToPlace(state, seat);
  if (!entry) throw new Error("You have no one to place.");
  if (!groupPlacementOptions(state, seat).includes(slot)) throw new Error("That slot isn't an option.");
  const s = state.seats[seat];
  const roster = [...s.roster];
  roster[slot] = entry;
  const seats = [...state.seats];
  seats[seat] = placeObvious({ ...s, roster, pending: (s.pending ?? []).slice(1) });
  return { ...state, seats };
}

/**
 * Seeds the finished teams and plays the bracket. The bracket has 4 spots for
 * up to 4 GMs and 8 for more; seeds without an opponent get a bye.
 */
/**
 * Standard bracket order for `size` seeds (a power of two), top to bottom:
 * each pairing adds up to size + 1, and #1 and #2 can only meet in the final.
 */
export function bracketOrder(size: number): number[] {
  let order = [1, 2];
  while (order.length < size) {
    const n = order.length * 2;
    order = order.flatMap((s) => [s, n + 1 - s]);
  }
  return order;
}

export function playBracket(state: GroupState): GroupResults {
  // Team rating as the series plays it: lineup strength plus chemistry, the
  // same number every results screen shows (so seeds, the bracket and the
  // series all agree).
  const ratings = state.seats.map((s) =>
    Number((teamStrength(s.roster) + chemistryBoost(s.roster, state.category)).toFixed(2)),
  );
  // Better team rating seeds higher; equal ratings fall back to priority order.
  const seeds = state.seats
    .map((_, i) => i)
    .sort((x, y) => ratings[y] - ratings[x] || state.priority.indexOf(x) - state.priority.indexOf(y));

  // The smallest bracket that fits everyone (4, 8 or 16 teams), in standard order.
  let size = 4;
  while (size < seeds.length) size *= 2;
  const order = bracketOrder(size);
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
      // Each series gets a unique stream prefix so it draws its own random values
      const seriesPrefix = `bracket:r${rounds.length}:m${round.length}`;
      const series = simulateSeries(state.seats[a].roster, state.seats[b].roster, state.category, seriesPrefix);
      const winner = series.winner === "user" ? a : b;
      const loser = winner === a ? b : a;
      // Places by the round you went out in: final loser 2nd, semis 3rd, quarters 5th, round of 16 9th.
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

/**
 * Finishing order for rating: further in the bracket is better, and between
 * GMs who went out in the same round, the better point differential in the
 * series they lost. Returns a place per seat (1 = champion; exact ties share).
 */
export function bracketPlaces(results: GroupResults): { place: number[]; pointDiff: number[] } {
  const seats = results.place.length;
  const exit = Array.from({ length: seats }, () => results.rounds.length);
  const pointDiff = Array.from({ length: seats }, () => 0);
  results.rounds.forEach((round, r) => {
    for (const s of round) {
      if (s.b === null || !s.series) continue;
      const loser = s.winner === s.a ? s.b : s.a;
      exit[loser] = r;
      // Series scores are from a's side.
      const diff = s.series.games.reduce((sum, g) => sum + g.userScore - g.cpuScore, 0);
      pointDiff[loser] = loser === s.a ? diff : -diff;
    }
  });
  const better = (x: number, y: number) => exit[y] - exit[x] || pointDiff[y] - pointDiff[x];
  const order = Array.from({ length: seats }, (_, i) => i).sort(better);
  const place = Array.from({ length: seats }, () => 0);
  order.forEach((seat, i) => {
    const prev = order[i - 1];
    place[seat] = i > 0 && better(prev, seat) === 0 ? place[prev] : i + 1;
  });
  return { place, pointDiff };
}

/** Validates one GM's list against the pool, returning it in pool order. */
export function validateGroupList(state: GroupState, list: unknown): GroupLine[] {
  if (!Array.isArray(list)) throw new Error("Bad list.");
  const byId = new Map<number, GroupLine>();
  for (const raw of list as Record<string, unknown>[]) {
    const id = Number(raw?.player_id);
    const passed = raw?.passed === true;
    // A real number only: Number() would read null as $0 and "3" as $3.
    const amount = passed ? 0 : typeof raw?.amount === "number" ? raw.amount : Number.NaN;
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
