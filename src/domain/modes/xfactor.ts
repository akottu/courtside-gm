/**
 * X-Factor: an add-on for Custom Games (never Online or rated play). Every
 * player in the pool comes with one trait, a buff or a nerf, and a chance
 * (10–50%) that it fires in each game of the series. Ratings don't change;
 * a trait only matters on the nights it fires.
 *
 * Everything works by adjusting players' ratings for one game, so each
 * mode's own team-strength formula (chemistry, Full GM weights and stars,
 * Blacktop's 3-man average, position penalties) applies on top unchanged.
 * A "team +2" is +2 to every player on that team; "their best player −8" is
 * −8 to that one player.
 *
 * Seeded like everything else: the same draft and seed give the same rolls.
 */
import type { DraftState } from "@/domain/draft/draft";
import { random } from "@/domain/rng";
import type { Player, Roster, RosterEntry, Side } from "@/domain/types";

export type TraitKind = "buff" | "nerf";

export interface TraitDef {
  id: string;
  name: string;
  emoji: string;
  kind: TraitKind;
  /** What it does when it fires, for the card. */
  text: string;
}

/** The trait a pool player carries, and the chance it fires each game (%). */
export interface PlayerTrait {
  id: string;
  chance: number;
}

/** DraftState.xfactor: traits by player id. */
export interface XFactorState {
  traits: Record<number, PlayerTrait>;
}

/** One trait that fired in a game, for the box score. */
export interface XEvent {
  side: Side;
  playerId: number;
  player: string;
  trait: string;
  /** What happened, e.g. "+10" or "sat out". */
  effect: string;
  /** Cancelled by another trait (Coach on the Floor, Momentum Killer, Bad Vibes). */
  cancelled?: boolean;
  /** Who cancelled it: "Brown's Momentum Killer". */
  by?: string;
}

/** "Jaylen Brown" → "Brown". */
const surname = (name: string) => name.split(" ").slice(1).join(" ") || name;

export const TRAITS: TraitDef[] = [
  // Player buffs
  { id: "hot-hand", name: "Hot Hand", emoji: "🔥", kind: "buff", text: "+10 to his rating" },
  { id: "sniper", name: "Sniper", emoji: "🎯", kind: "buff", text: "+8 to his rating" },
  { id: "ice-water", name: "Ice Water", emoji: "🧊", kind: "buff", text: "+15 in Games 5–7" },
  { id: "iron-man", name: "Iron Man", emoji: "💪", kind: "buff", text: "Immune to team nerfs; +4" },
  { id: "home-cookin", name: "Home Cookin'", emoji: "🏠", kind: "buff", text: "+8 in home games" },
  { id: "contract-year", name: "Contract Year", emoji: "💰", kind: "buff", text: "+10 if you got him cheap" },
  { id: "chip-on-shoulder", name: "Chip on Shoulder", emoji: "😤", kind: "buff", text: "+12 after a loss" },
  { id: "rookie-leap", name: "Rookie Leap", emoji: "🌟", kind: "buff", text: "+4 in Game 1, +2 more each game" },
  // Team buffs
  { id: "floor-general", name: "Floor General", emoji: "📣", kind: "buff", text: "Whole team +2" },
  {
    id: "old-friends",
    name: "Old Friends",
    emoji: "🤝",
    kind: "buff",
    text: "Team +1.5 per teammate who shared a team with him",
  },
  { id: "era-brothers", name: "Era Brothers", emoji: "🕰️", kind: "buff", text: "Team +1 per teammate from his era" },
  { id: "alpha", name: "Alpha", emoji: "👑", kind: "buff", text: "Team +3 if he's your best player" },
  { id: "coach-on-floor", name: "Coach on the Floor", emoji: "🧠", kind: "buff", text: "Cancels one nerf on his team" },
  { id: "sixth-man", name: "Sixth Man", emoji: "🔄", kind: "buff", text: "Your lowest-rated player +10" },
  { id: "frugal", name: "Frugal", emoji: "💸", kind: "buff", text: "Team +1 for every eighth of your budget left" },
  // Buffs that hit the opponent
  { id: "lockdown", name: "Lockdown", emoji: "🛡️", kind: "buff", text: "Opponent's best player −8" },
  { id: "trash-talker", name: "Trash Talker", emoji: "🗣️", kind: "buff", text: "Opponent's lowest-rated player −10" },
  { id: "rim-protector", name: "Rim Protector", emoji: "🚫", kind: "buff", text: "Opponent's best big (C/PF) −6" },
  {
    id: "momentum-killer",
    name: "Momentum Killer",
    emoji: "🧯",
    kind: "buff",
    text: "Cancels one of the opponent's buffs",
  },
  { id: "hostile-crowd", name: "Hostile Crowd", emoji: "🏟️", kind: "buff", text: "Opponent −1.5 in your home games" },
  // Player nerfs
  { id: "crashing-out", name: "Crashing Out", emoji: "💥", kind: "nerf", text: "−12 to his rating" },
  { id: "injury-prone", name: "Injury Prone", emoji: "🚑", kind: "nerf", text: "Sits out: a 60-rated sub plays" },
  { id: "ego", name: "Ego", emoji: "🎭", kind: "nerf", text: "−8 if he's not your best player" },
  { id: "slow-starter", name: "Slow Starter", emoji: "😴", kind: "nerf", text: "−10 in Games 1–2" },
  { id: "choker", name: "Choker", emoji: "😰", kind: "nerf", text: "−12 in Games 5–7" },
  { id: "bad-traveler", name: "Bad Traveler", emoji: "✈️", kind: "nerf", text: "−8 in road games" },
  {
    id: "overpaid",
    name: "Overpaid",
    emoji: "🤑",
    kind: "nerf",
    text: "−10 if you paid a fifth of your budget or more",
  },
  { id: "cold-streak", name: "Cold Streak", emoji: "🥶", kind: "nerf", text: "−6, and it sticks the next game" },
  { id: "old-legs", name: "Old Legs", emoji: "🧓", kind: "nerf", text: "−2 per game after Game 3" },
  { id: "distracted", name: "Distracted", emoji: "📱", kind: "nerf", text: "−8 after two wins in a row" },
  // Team nerfs
  { id: "locker-room-cancer", name: "Locker Room Cancer", emoji: "☣️", kind: "nerf", text: "Whole team −2" },
  {
    id: "out-of-era",
    name: "Out of His Era",
    emoji: "⌛",
    kind: "nerf",
    text: "Team −2 if no teammate shares his era",
  },
  {
    id: "too-many-cooks",
    name: "Too Many Cooks",
    emoji: "🍳",
    kind: "nerf",
    text: "Team −1.5 per other teammate rated 90+",
  },
  { id: "ball-hog", name: "Ball Hog", emoji: "🔒", kind: "nerf", text: "He's +5, every teammate −3" },
  { id: "no-spacing", name: "No Spacing", emoji: "🧱", kind: "nerf", text: "Team −2 if he's out of position" },
  { id: "bad-vibes", name: "Bad Vibes", emoji: "🌧️", kind: "nerf", text: "Cancels one buff on his team" },
  { id: "wild-card", name: "Wild Card", emoji: "🎲", kind: "nerf", text: "Team +4 or −4, coin flip" },
  // Rivalry and conditional nerfs
  {
    id: "old-rival",
    name: "Old Rival",
    emoji: "⚔️",
    kind: "nerf",
    text: "−8 if the opponent has a player from one of his old teams",
  },
  {
    id: "star-struck",
    name: "Star-Struck",
    emoji: "👀",
    kind: "nerf",
    text: "−6 if the opponent's best player is rated higher",
  },
  {
    id: "fast-break-liability",
    name: "Fast Break Liability",
    emoji: "🏃",
    kind: "nerf",
    text: "−8 against a team with more guards",
  },
];

const byId = new Map(TRAITS.map((t) => [t.id, t]));
/** Buff or nerf, by trait id (for the CPU's pricing). */
export const TRAIT_KIND: Record<string, TraitKind> = Object.fromEntries(TRAITS.map((t) => [t.id, t.kind]));
export const traitDef = (id: string): TraitDef | undefined => byId.get(id);

/** Gives every pool player a random trait and chance (10–50%). Must run inside the draft's seed. */
export function assignTraits(pool: Player[]): XFactorState {
  const traits: Record<number, PlayerTrait> = {};
  for (const p of pool) {
    const def = TRAITS[Math.floor(random(`xf-trait:${p.id}`) * TRAITS.length)];
    const chance = 10 + Math.floor(random(`xf-chance:${p.id}`) * 9) * 5; // 10, 15, … 50
    traits[p.id] = { id: def.id, chance };
  }
  return { traits };
}

/** Adds X-Factor to a fresh draft. Must run inside the draft's seed. */
export function withXFactor(state: DraftState): DraftState {
  const all = [...(state.currentPlayer ? [state.currentPlayer] : []), ...state.queue, ...state.pool];
  const seen = new Map(all.map((p) => [p.id, p]));
  return { ...state, xfactor: assignTraits(Array.from(seen.values())) };
}

// ── One game ─────────────────────────────────────────────────────────

const USER_HOME_GAMES = new Set([1, 2, 5, 7]);
const GUARDS = new Set(["PG", "SG", "G"]);
const BIGS = new Set(["C", "PF", "B"]);

interface GameContext {
  game: number;
  /** Results so far, from the user's side. */
  history: boolean[];
  /** Cold Streak players that fired last game. */
  coldCarry: Set<number>;
  budget: number;
  moneyLeft: Record<Side, number>;
  /** Out of position in his slot (any penalty). */
  outOfPosition: (entry: RosterEntry, slot: number) => boolean;
}

interface Fired {
  side: Side;
  entry: RosterEntry;
  slot: number;
  def: TraitDef;
}

const other = (s: Side): Side => (s === "user" ? "cpu" : "user");
const filled = (r: Roster) =>
  r.map((e, i) => ({ e, i })).filter((x): x is { e: RosterEntry; i: number } => Boolean(x.e));
const best = (r: Roster) => filled(r).sort((a, b) => b.e.player.rating - a.e.player.rating)[0];
const worst = (r: Roster) => filled(r).sort((a, b) => a.e.player.rating - b.e.player.rating)[0];
const shareTeam = (a: Player, b: Player) => a.teams.some((t) => b.teams.includes(t));

/**
 * Rolls every trait on both rosters for one game and works out what each
 * firing does. Returns rating deltas per side and slot, players who sat
 * (Injury Prone), and the events for the box score.
 */
export function xfactorGame(
  rosters: Record<Side, Roster>,
  xf: XFactorState,
  ctx: GameContext,
  prefix: string,
): { delta: Record<Side, number[]>; sat: Record<Side, Set<number>>; events: XEvent[]; cold: Set<number> } {
  const delta: Record<Side, number[]> = { user: rosters.user.map(() => 0), cpu: rosters.cpu.map(() => 0) };
  const sat: Record<Side, Set<number>> = { user: new Set(), cpu: new Set() };
  const events: XEvent[] = [];
  const cold = new Set<number>();
  const home = (side: Side) => (side === "user" ? USER_HOME_GAMES.has(ctx.game) : !USER_HOME_GAMES.has(ctx.game));
  const lastWon = (side: Side) => {
    const last = ctx.history[ctx.history.length - 1];
    return last === undefined ? null : side === "user" ? last : !last;
  };
  const twoStraight = (side: Side) => {
    const h = ctx.history.slice(-2);
    return h.length === 2 && h.every((w) => (side === "user" ? w : !w));
  };

  // 1. Roll.
  const fired: Fired[] = [];
  for (const side of ["user", "cpu"] as Side[]) {
    filled(rosters[side]).forEach(({ e, i }) => {
      const t = xf.traits[e.player.id];
      const def = t && traitDef(t.id);
      if (!def) return;
      const carried = def.id === "cold-streak" && ctx.coldCarry.has(e.player.id);
      if (carried || random(`${prefix}:xf:${side}:${e.player.id}:g${ctx.game}`) * 100 < t.chance)
        fired.push({ side, entry: e, slot: i, def });
    });
  }

  // 2. Cancellations: Coach on the Floor (one of your nerfs), Momentum
  //    Killer (one of their buffs), Bad Vibes (one of your buffs). Each
  //    cancels the strongest-looking one it can.
  const cancelled = new Set<Fired>();
  /** Canceller → what it cancelled, and the other way round. */
  const target = new Map<Fired, Fired>();
  const cancelledBy = new Map<Fired, Fired>();
  const cancelOne = (by: Fired, pred: (f: Fired) => boolean) => {
    const t = fired.find((f) => !cancelled.has(f) && pred(f));
    if (!t) return;
    cancelled.add(t);
    target.set(by, t);
    cancelledBy.set(t, by);
  };
  for (const f of fired) {
    if (cancelled.has(f)) continue;
    if (f.def.id === "coach-on-floor") cancelOne(f, (g) => g.side === f.side && g.def.kind === "nerf");
    if (f.def.id === "momentum-killer")
      cancelOne(f, (g) => g.side !== f.side && g.def.kind === "buff" && g.def.id !== "momentum-killer");
    if (f.def.id === "bad-vibes") cancelOne(f, (g) => g.side === f.side && g.def.kind === "buff" && g !== f);
  }
  const traitOf = (f: Fired) => `${surname(f.entry.player.name)}'s ${f.def.name}`;
  /** A canceller's line: what it cancelled, or nothing to show if there was nothing to cancel. */
  const cancels = (f: Fired) => {
    const t = target.get(f);
    return t ? `cancels ${traitOf(t)}` : null;
  };

  // 3. Effects.
  const ironMen = (side: Side) =>
    new Set(fired.filter((f) => f.side === side && f.def.id === "iron-man" && !cancelled.has(f)).map((f) => f.slot));
  const team = (side: Side, amount: number, exceptSlot?: number) => {
    const iron = amount < 0 ? ironMen(side) : new Set<number>();
    filled(rosters[side]).forEach(({ i }) => {
      if (i !== exceptSlot && !iron.has(i)) delta[side][i] += amount;
    });
  };
  const one = (side: Side, slot: number, amount: number) => {
    if (amount < 0 && ironMen(side).has(slot)) return;
    delta[side][slot] += amount;
  };
  const fmt = (n: number) => `${n > 0 ? "+" : ""}${Math.round(n * 10) / 10}`;

  for (const f of fired) {
    const { side, entry, slot, def } = f;
    const p = entry.player;
    const mine = rosters[side];
    const theirs = rosters[other(side)];
    const mates = filled(mine).filter((x) => x.i !== slot);
    const isBest = best(mine)?.i === slot;
    let effect: string | null = null;
    const apply = (fn: () => string | null) => {
      if (cancelled.has(f)) {
        effect = "cancelled";
        return;
      }
      effect = fn();
    };

    switch (def.id) {
      case "hot-hand":
        apply(() => (one(side, slot, 10), "+10"));
        break;
      case "sniper":
        apply(() => (one(side, slot, 8), "+8"));
        break;
      case "ice-water":
        if (ctx.game >= 5) apply(() => (one(side, slot, 15), "+15"));
        break;
      case "iron-man":
        apply(() => (one(side, slot, 4), "+4, nerf-proof"));
        break;
      case "home-cookin":
        if (home(side)) apply(() => (one(side, slot, 8), "+8 at home"));
        break;
      case "contract-year":
        if (entry.paid <= ctx.budget * 0.08) apply(() => (one(side, slot, 10), "+10"));
        break;
      case "chip-on-shoulder":
        if (lastWon(side) === false) apply(() => (one(side, slot, 12), "+12"));
        break;
      case "rookie-leap":
        apply(() => {
          const n = 4 + 2 * (ctx.game - 1);
          one(side, slot, n);
          return fmt(n);
        });
        break;
      case "floor-general":
        apply(() => (team(side, 2), "team +2"));
        break;
      case "old-friends": {
        const n = mates.filter((m) => shareTeam(m.e.player, p)).length;
        if (n > 0) apply(() => (team(side, 1.5 * n), `team ${fmt(1.5 * n)}`));
        break;
      }
      case "era-brothers": {
        const n = mates.filter((m) => m.e.player.era === p.era).length;
        if (n > 0) apply(() => (team(side, n), `team ${fmt(n)}`));
        break;
      }
      case "alpha":
        if (isBest) apply(() => (team(side, 3), "team +3"));
        break;
      case "coach-on-floor":
        apply(() => cancels(f));
        break;
      case "sixth-man": {
        const w = worst(mine);
        if (w) apply(() => (one(side, w.i, 10), `${w.e.player.name.split(" ").slice(-1)[0]} +10`));
        break;
      }
      case "frugal": {
        const n = Math.floor(ctx.moneyLeft[side] / (ctx.budget / 8));
        if (n > 0) apply(() => (team(side, n), `team ${fmt(n)}`));
        break;
      }
      case "lockdown": {
        const b = best(theirs);
        if (b) apply(() => (one(other(side), b.i, -8), `${b.e.player.name.split(" ").slice(-1)[0]} −8`));
        break;
      }
      case "trash-talker": {
        const w = worst(theirs);
        if (w) apply(() => (one(other(side), w.i, -10), `${w.e.player.name.split(" ").slice(-1)[0]} −10`));
        break;
      }
      case "rim-protector": {
        const big = filled(theirs)
          .filter((x) => BIGS.has(x.e.player.positions[0]))
          .sort((a, b) => b.e.player.rating - a.e.player.rating)[0];
        if (big) apply(() => (one(other(side), big.i, -6), `${big.e.player.name.split(" ").slice(-1)[0]} −6`));
        break;
      }
      case "momentum-killer":
        apply(() => cancels(f));
        break;
      case "hostile-crowd":
        if (home(side)) apply(() => (team(other(side), -1.5), "their team −1.5"));
        break;
      case "crashing-out":
        apply(() => (one(side, slot, -12), "−12"));
        break;
      case "injury-prone":
        apply(() => {
          if (ironMen(side).has(slot)) return null;
          sat[side].add(slot);
          return "sat out";
        });
        break;
      case "ego":
        if (!isBest) apply(() => (one(side, slot, -8), "−8"));
        break;
      case "slow-starter":
        if (ctx.game <= 2) apply(() => (one(side, slot, -10), "−10"));
        break;
      case "choker":
        if (ctx.game >= 5) apply(() => (one(side, slot, -12), "−12"));
        break;
      case "bad-traveler":
        if (!home(side)) apply(() => (one(side, slot, -8), "−8 on the road"));
        break;
      case "overpaid":
        if (entry.paid >= ctx.budget * 0.2) apply(() => (one(side, slot, -10), "−10"));
        break;
      case "cold-streak": {
        // Sticks for one more game, then it's over (a carried game doesn't carry again).
        const carried = ctx.coldCarry.has(p.id);
        apply(() => {
          if (!carried) cold.add(p.id);
          one(side, slot, -6);
          return carried ? "−6, still cold" : "−6";
        });
        break;
      }
      case "old-legs":
        if (ctx.game > 3)
          apply(() => {
            const n = -2 * (ctx.game - 3);
            one(side, slot, n);
            return fmt(n);
          });
        break;
      case "distracted":
        if (twoStraight(side)) apply(() => (one(side, slot, -8), "−8"));
        break;
      case "locker-room-cancer":
        apply(() => (team(side, -2), "team −2"));
        break;
      case "out-of-era":
        if (!mates.some((m) => m.e.player.era === p.era)) apply(() => (team(side, -2), "team −2"));
        break;
      case "too-many-cooks": {
        const n = mates.filter((m) => m.e.player.rating >= 90).length;
        if (n > 0) apply(() => (team(side, -1.5 * n), `team ${fmt(-1.5 * n)}`));
        break;
      }
      case "ball-hog":
        apply(() => {
          one(side, slot, 5);
          team(side, -3, slot);
          return "+5, teammates −3";
        });
        break;
      case "no-spacing":
        if (ctx.outOfPosition(entry, slot)) apply(() => (team(side, -2), "team −2"));
        break;
      case "bad-vibes":
        apply(() => cancels(f));
        break;
      case "wild-card":
        apply(() => {
          const up = random(`${prefix}:xf-wild:${side}:${p.id}:g${ctx.game}`) < 0.5;
          team(side, up ? 4 : -4);
          return up ? "team +4" : "team −4";
        });
        break;
      case "old-rival":
        if (filled(theirs).some((x) => shareTeam(x.e.player, p))) apply(() => (one(side, slot, -8), "−8"));
        break;
      case "star-struck": {
        const b = best(theirs);
        if (b && b.e.player.rating > p.rating) apply(() => (one(side, slot, -6), "−6"));
        break;
      }
      case "fast-break-liability": {
        const guards = (r: Roster) => filled(r).filter((x) => GUARDS.has(x.e.player.positions[0])).length;
        if (guards(theirs) > guards(mine)) apply(() => (one(side, slot, -8), "−8"));
        break;
      }
    }
    const by = cancelledBy.get(f);
    if (effect)
      events.push({
        side,
        playerId: p.id,
        player: p.name,
        trait: def.id,
        effect,
        ...(effect === "cancelled" ? { cancelled: true, ...(by ? { by: traitOf(by) } : {}) } : {}),
      });
  }
  return { delta, sat, events, cold };
}

/** A roster with this game's adjustments applied (ratings floored at 30; a player who sat is a 60). */
export function adjustRoster(roster: Roster, delta: number[], sat: Set<number>): Roster {
  return roster.map((e, i) => {
    if (!e) return e;
    const rating = sat.has(i) ? 60 : Math.max(30, Math.round(e.player.rating + delta[i]));
    return rating === e.player.rating ? e : { ...e, player: { ...e.player, rating } };
  });
}

/**
 * A series with X-Factor: each game, roll the traits, adjust both rosters
 * for that game, and play it with the mode's own strength formula and game
 * sim. `playGame` gets the adjusted strengths and returns whether the user
 * won (plus whatever result shape the mode uses).
 */
export function playXFactorSeries<G extends { userWin: boolean }>(opts: {
  state: DraftState;
  prefix: string;
  /** Games to win (4 for a best-of-7, 1 for Blacktop). */
  toWin: number;
  strength: (roster: Roster, side: Side) => number;
  playGame: (userStrength: number, cpuStrength: number, game: number) => G;
  budget: number;
  moneyLeft: Record<Side, number>;
  outOfPosition: (entry: RosterEntry, slot: number) => boolean;
}): { games: G[]; events: XEvent[][] } {
  const { state, prefix, toWin } = opts;
  const xf = state.xfactor!;
  const games: G[] = [];
  const events: XEvent[][] = [];
  const history: boolean[] = [];
  let coldCarry = new Set<number>();
  let userWins = 0;
  let cpuWins = 0;
  for (let game = 1; userWins < toWin && cpuWins < toWin && game <= 2 * toWin - 1; game++) {
    const r = xfactorGame(
      { user: state.userRoster, cpu: state.cpuRoster },
      xf,
      { game, history, coldCarry, budget: opts.budget, moneyLeft: opts.moneyLeft, outOfPosition: opts.outOfPosition },
      prefix,
    );
    const us = opts.strength(adjustRoster(state.userRoster, r.delta.user, r.sat.user), "user");
    const cs = opts.strength(adjustRoster(state.cpuRoster, r.delta.cpu, r.sat.cpu), "cpu");
    const result = opts.playGame(us, cs, game);
    games.push(result);
    events.push(r.events);
    history.push(result.userWin);
    coldCarry = r.cold;
    if (result.userWin) userWins++;
    else cpuWins++;
  }
  return { games, events };
}

/** The X-Factor view from the other side (head-to-head guests): events' sides flip. */
export function flipEvents(events: XEvent[][]): XEvent[][] {
  return events.map((g) => g.map((e) => ({ ...e, side: other(e.side) })));
}
