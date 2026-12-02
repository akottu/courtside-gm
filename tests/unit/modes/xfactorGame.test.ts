/**
 * xfactorGame (src/domain/modes/xfactor.ts): one X-Factor game's trait rolls
 * for both rosters: each trait that fires (and isn't cancelled) changes
 * ratings as its card says, a player may sit, and every firing is listed as
 * an event for the box score.
 *
 * Starting state for every trait: the user's five rated 90/85/80/75/70 and
 * the CPU's 88/84/79/74/71 (PG, SG, SF, PF, C in their natural slots, every
 * player on his own franchise, all from the 2020s), game 1, no history, $25
 * budgets fully spent; only the players named carry a trait, firing 100% of games.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { xfactorGame, type PlayerTrait } from "@/domain/modes/xfactor";
import { withSeed } from "@/domain/rng";
import type { Roster, Side } from "@/domain/types";
import { seeds } from "../../helpers/draft";
import { naturalFive, xfContext, type XfContext } from "../../helpers/coreSim";

interface Setup {
  /** [side, slot, trait id] for each player who carries a trait (firing 100%). */
  traits: [Side, number, string][];
  ctx?: Partial<XfContext>;
  /** Changes to the starting rosters before the game. */
  tweak?: (r: Record<Side, Roster>) => void;
  seed?: string;
  chance?: number;
}

function play({ traits, ctx, tweak, seed = "xg", chance = 100 }: Setup) {
  const rosters: Record<Side, Roster> = {
    user: naturalFive(90, 85, 80, 75, 70),
    cpu: naturalFive(88, 84, 79, 74, 71),
  };
  tweak?.(rosters);
  const t: Record<number, PlayerTrait> = {};
  for (const [side, slot, id] of traits) t[rosters[side][slot]!.player.id] = { id, chance };
  const r = withSeed(seed, () => xfactorGame(rosters, { traits: t }, xfContext(ctx), "xg"));
  return { ...r, rosters };
}

const zero = [0, 0, 0, 0, 0];
const only = (slot: number, n: number) => zero.map((_, i) => (i === slot ? n : 0));
const all = (n: number) => zero.map(() => n);

interface Case extends Setup {
  name: string;
  user?: number[];
  cpu?: number[];
  /** The one event expected, as its effect text; null for none. */
  effect?: string | null;
}

// ── Happy: every trait that fires does what its card says ──────────

const FIRES: Case[] = [
  { name: "Hot Hand: +10 to him", traits: [["user", 2, "hot-hand"]], user: only(2, 10), effect: "+10" },
  { name: "Sniper: +8 to him", traits: [["user", 2, "sniper"]], user: only(2, 8), effect: "+8" },
  {
    name: "Ice Water: +15 in Game 5",
    traits: [["user", 1, "ice-water"]],
    ctx: { game: 5 },
    user: only(1, 15),
    effect: "+15",
  },
  {
    name: "Iron Man: +4 to him, and his team's nerf skips him",
    traits: [
      ["user", 0, "iron-man"],
      ["user", 1, "locker-room-cancer"],
    ],
    user: [4, -2, -2, -2, -2],
  },
  {
    name: "Home Cookin': +8 for the user at home in Game 1",
    traits: [["user", 3, "home-cookin"]],
    user: only(3, 8),
    effect: "+8 at home",
  },
  {
    name: "Home Cookin': +8 for the CPU at home in Game 3",
    traits: [["cpu", 3, "home-cookin"]],
    ctx: { game: 3 },
    cpu: only(3, 8),
  },
  {
    name: "Contract Year: +10 if he cost 8% of the budget or less ($2 of $25)",
    traits: [["user", 0, "contract-year"]],
    tweak: (r) => (r.user[0]!.paid = 2),
    user: only(0, 10),
  },
  {
    name: "Chip on Shoulder: +12 after a loss",
    traits: [["user", 0, "chip-on-shoulder"]],
    ctx: { game: 2, history: [false] },
    user: only(0, 12),
  },
  {
    name: "Rookie Leap: +4 in Game 1, +2 more each game (+8 in Game 3)",
    traits: [["user", 4, "rookie-leap"]],
    ctx: { game: 3 },
    user: only(4, 8),
    effect: "+8",
  },
  { name: "Floor General: whole team +2", traits: [["user", 2, "floor-general"]], user: all(2), effect: "team +2" },
  {
    name: "Old Friends: team +1.5 per teammate who shared a franchise with him",
    traits: [["user", 0, "old-friends"]],
    tweak: (r) => {
      r.user[1]!.player.teams = [...r.user[1]!.player.teams, ...r.user[0]!.player.teams];
      r.user[2]!.player.teams = [...r.user[0]!.player.teams];
    },
    user: all(3),
    effect: "team +3",
  },
  {
    name: "Era Brothers: team +1 per teammate from his era",
    traits: [["user", 0, "era-brothers"]],
    tweak: (r) => {
      r.user[3]!.player.era = "1990s";
      r.user[4]!.player.era = "1990s";
    },
    user: all(2),
  },
  { name: "Alpha: team +3 when he's the best player", traits: [["user", 0, "alpha"]], user: all(3) },
  {
    name: "Coach on the Floor: cancels a nerf on his team",
    traits: [
      ["user", 0, "coach-on-floor"],
      ["user", 1, "crashing-out"],
    ],
    user: zero,
  },
  {
    name: "Sixth Man: the team's lowest-rated player +10",
    traits: [["user", 0, "sixth-man"]],
    user: only(4, 10),
  },
  {
    name: "Frugal: team +1 per eighth of the budget left ($10 of $25 is three eighths)",
    traits: [["user", 0, "frugal"]],
    ctx: { moneyLeft: { user: 10, cpu: 0 } },
    user: all(3),
  },
  { name: "Lockdown: the opponent's best player −8", traits: [["user", 3, "lockdown"]], cpu: only(0, -8) },
  {
    name: "Trash Talker: the opponent's lowest-rated player −10",
    traits: [["user", 3, "trash-talker"]],
    cpu: only(4, -10),
  },
  {
    name: "Rim Protector: the opponent's best big (C/PF) −6",
    traits: [["user", 0, "rim-protector"]],
    cpu: only(3, -6),
  },
  {
    name: "Momentum Killer: cancels one of the opponent's buffs",
    traits: [
      ["user", 0, "momentum-killer"],
      ["cpu", 2, "hot-hand"],
    ],
    cpu: zero,
  },
  {
    name: "Hostile Crowd: the opponent −1.5 in his home game",
    traits: [["user", 0, "hostile-crowd"]],
    cpu: all(-1.5),
    effect: "their team −1.5",
  },
  { name: "Crashing Out: −12 to him", traits: [["user", 1, "crashing-out"]], user: only(1, -12), effect: "−12" },
  {
    name: "Ego: −8 when he isn't the best player",
    traits: [["user", 1, "ego"]],
    user: only(1, -8),
  },
  {
    name: "Slow Starter: −10 in Game 2",
    traits: [["user", 1, "slow-starter"]],
    ctx: { game: 2 },
    user: only(1, -10),
  },
  { name: "Choker: −12 in Game 6", traits: [["user", 1, "choker"]], ctx: { game: 6 }, user: only(1, -12) },
  {
    name: "Bad Traveler: −8 on the road (the user in Game 3)",
    traits: [["user", 1, "bad-traveler"]],
    ctx: { game: 3 },
    user: only(1, -8),
    effect: "−8 on the road",
  },
  {
    name: "Overpaid: −10 if he cost a fifth of the budget or more ($5 of $25)",
    traits: [["user", 0, "overpaid"]],
    tweak: (r) => (r.user[0]!.paid = 5),
    user: only(0, -10),
  },
  { name: "Cold Streak: −6 to him", traits: [["user", 2, "cold-streak"]], user: only(2, -6), effect: "−6" },
  {
    name: "Old Legs: −2 per game after Game 3 (−4 in Game 5)",
    traits: [["user", 2, "old-legs"]],
    ctx: { game: 5 },
    user: only(2, -4),
  },
  {
    name: "Distracted: −8 after two wins in a row",
    traits: [["user", 2, "distracted"]],
    ctx: { game: 3, history: [true, true] },
    user: only(2, -8),
  },
  { name: "Locker Room Cancer: whole team −2", traits: [["user", 2, "locker-room-cancer"]], user: all(-2) },
  {
    name: "Out of His Era: team −2 when no teammate shares his era",
    traits: [["user", 2, "out-of-era"]],
    tweak: (r) => (r.user[2]!.player.era = "1960s"),
    user: all(-2),
  },
  {
    name: "Too Many Cooks: team −1.5 per other teammate rated 90+",
    traits: [["user", 2, "too-many-cooks"]],
    user: all(-1.5),
  },
  {
    name: "Ball Hog: +5 to him, every teammate −3",
    traits: [["user", 2, "ball-hog"]],
    user: [-3, -3, 5, -3, -3],
    effect: "+5, teammates −3",
  },
  {
    name: "No Spacing: team −2 when he's out of position",
    traits: [["user", 2, "no-spacing"]],
    ctx: { outOfPosition: (_e, slot) => slot === 2 },
    user: all(-2),
  },
  {
    name: "Bad Vibes: cancels a buff on his own team",
    traits: [
      ["user", 0, "bad-vibes"],
      ["user", 2, "hot-hand"],
    ],
    user: zero,
  },
  {
    name: "Old Rival: −8 when the opponent has a player from one of his franchises",
    traits: [["user", 2, "old-rival"]],
    tweak: (r) => (r.cpu[4]!.player.teams = [...r.user[2]!.player.teams]),
    user: only(2, -8),
  },
  {
    name: "Star-Struck: −6 when the opponent's best is rated higher than him",
    traits: [["user", 1, "star-struck"]],
    user: only(1, -6),
  },
  {
    name: "Fast Break Liability: −8 against a team with more guards",
    traits: [["user", 2, "fast-break-liability"]],
    tweak: (r) => (r.cpu[2]!.player.positions = ["SG"]),
    user: only(2, -8),
  },
];

for (const c of FIRES) {
  test(`${c.name}`, () => {
    const r = play(c);
    assert.deepEqual(r.delta.user, c.user ?? zero, "user changes");
    assert.deepEqual(r.delta.cpu, c.cpu ?? zero, "CPU changes");
    if (c.effect !== undefined) {
      const [side, slot] = c.traits[0];
      const e = r.events.find((x) => x.playerId === r.rosters[side][slot]!.player.id);
      assert.equal(e?.effect, c.effect);
      assert.equal(e?.side, side);
    }
  });
}

test("Injury Prone: he sits out (his slot is listed as sat), and his rating isn't changed", () => {
  const r = play({ traits: [["cpu", 1, "injury-prone"]] });
  assert.deepEqual(Array.from(r.sat.cpu), [1]);
  assert.deepEqual(Array.from(r.sat.user), []);
  assert.deepEqual(r.delta.cpu, zero);
  assert.equal(r.events[0].effect, "sat out");
});

test("Cold Streak: fired this game, he's carried into the next", () => {
  const r = play({ traits: [["user", 2, "cold-streak"]] });
  assert.deepEqual(Array.from(r.cold), [r.rosters.user[2]!.player.id]);
});

test("Wild Card: the whole team +4 or −4 on a coin flip, both seen over 20 games", () => {
  const seen = new Set<number>();
  for (const s of seeds("xg-wild", 20)) {
    const r = play({ traits: [["user", 0, "wild-card"]], seed: s });
    assert.ok(r.delta.user.every((d) => d === r.delta.user[0]) && Math.abs(r.delta.user[0]) === 4, `${r.delta.user}`);
    seen.add(r.delta.user[0]);
  }
  assert.deepEqual(Array.from(seen).sort(), [-4, 4]);
});

test("a cancelled trait is listed as cancelled, by whose trait", () => {
  const r = play({
    traits: [
      ["user", 0, "momentum-killer"],
      ["cpu", 2, "hot-hand"],
    ],
  });
  const killer = r.events.find((e) => e.trait === "momentum-killer");
  const hot = r.events.find((e) => e.trait === "hot-hand");
  const cpuName = r.rosters.cpu[2]!.player.name.split(" ").slice(1).join(" ");
  const userName = r.rosters.user[0]!.player.name.split(" ").slice(1).join(" ");
  assert.equal(killer?.effect, `cancels ${cpuName}'s Hot Hand`);
  assert.deepEqual(
    [hot?.side, hot?.effect, hot?.cancelled, hot?.by],
    ["cpu", "cancelled", true, `${userName}'s Momentum Killer`],
  );
});

// ── Sad: a trait that fires but whose condition isn't met does nothing ──

const QUIET: Case[] = [
  { name: "Ice Water does nothing in Game 4", traits: [["user", 1, "ice-water"]], ctx: { game: 4 } },
  { name: "Home Cookin' does nothing on the road", traits: [["user", 3, "home-cookin"]], ctx: { game: 3 } },
  {
    name: "Contract Year does nothing for a player who cost more than 8% ($3 of $25)",
    traits: [["user", 0, "contract-year"]],
    tweak: (r) => (r.user[0]!.paid = 3),
  },
  {
    name: "Chip on Shoulder does nothing after a win",
    traits: [["user", 0, "chip-on-shoulder"]],
    ctx: { game: 2, history: [true] },
  },
  { name: "Chip on Shoulder does nothing in Game 1", traits: [["user", 0, "chip-on-shoulder"]] },
  { name: "Alpha does nothing when he isn't the best player", traits: [["user", 1, "alpha"]] },
  {
    name: "Frugal does nothing with less than an eighth left",
    traits: [["user", 0, "frugal"]],
    ctx: { moneyLeft: { user: 3, cpu: 0 } },
  },
  { name: "Hostile Crowd does nothing on the road", traits: [["user", 0, "hostile-crowd"]], ctx: { game: 3 } },
  { name: "Ego does nothing for the best player", traits: [["user", 0, "ego"]] },
  { name: "Slow Starter does nothing in Game 3", traits: [["user", 1, "slow-starter"]], ctx: { game: 3 } },
  { name: "Choker does nothing in Game 4", traits: [["user", 1, "choker"]], ctx: { game: 4 } },
  { name: "Bad Traveler does nothing at home", traits: [["user", 1, "bad-traveler"]] },
  {
    name: "Overpaid does nothing under a fifth of the budget ($4 of $25)",
    traits: [["user", 0, "overpaid"]],
    tweak: (r) => (r.user[0]!.paid = 4),
  },
  { name: "Old Legs does nothing in Game 3", traits: [["user", 2, "old-legs"]], ctx: { game: 3 } },
  {
    name: "Distracted does nothing after a loss and a win",
    traits: [["user", 2, "distracted"]],
    ctx: { game: 3, history: [false, true] },
  },
  { name: "Out of His Era does nothing when a teammate shares his era", traits: [["user", 2, "out-of-era"]] },
  { name: "No Spacing does nothing in position", traits: [["user", 2, "no-spacing"]] },
  { name: "Old Rival does nothing without an old teammate across", traits: [["user", 2, "old-rival"]] },
  { name: "Star-Struck does nothing when he's rated above their best", traits: [["user", 0, "star-struck"]] },
  { name: "Fast Break Liability does nothing against as many guards", traits: [["user", 2, "fast-break-liability"]] },
  { name: "Old Friends does nothing with no old teammate", traits: [["user", 0, "old-friends"]] },
  {
    name: "Coach on the Floor with no nerf to cancel does nothing and isn't listed",
    traits: [["user", 0, "coach-on-floor"]],
    effect: null,
  },
];

for (const c of QUIET) {
  test(c.name, () => {
    const r = play(c);
    assert.deepEqual(r.delta.user, zero);
    assert.deepEqual(r.delta.cpu, zero);
    assert.deepEqual(r.events, []);
  });
}

test("a trait with a 0% chance never fires", () => {
  const r = play({ traits: [["user", 0, "hot-hand"]], chance: 0 });
  assert.deepEqual(r.delta.user, zero);
  assert.deepEqual(r.events, []);
});

test("a Cold Streak carried from last game fires even at 0%, and doesn't carry again", () => {
  const rosters = { user: naturalFive(80), cpu: naturalFive(80) };
  const id = rosters.user[2]!.player.id;
  const r = withSeed("xg-carry", () =>
    xfactorGame(
      rosters,
      { traits: { [id]: { id: "cold-streak", chance: 0 } } },
      xfContext({ game: 2, coldCarry: new Set([id]) }),
      "xg",
    ),
  );
  assert.deepEqual(r.delta.user, only(2, -6));
  assert.equal(r.events[0].effect, "−6, still cold");
  assert.deepEqual(Array.from(r.cold), []);
});

test("a trait's roll is about as often as its chance (40% over 200 games, within 0.1)", () => {
  let fired = 0;
  for (const s of seeds("xg-chance", 200))
    if (play({ traits: [["user", 0, "sniper"]], chance: 40, seed: s }).events.length) fired++;
  assert.ok(Math.abs(fired / 200 - 0.4) < 0.1, `${fired}/200`);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a trait id that doesn't exist, or a player with no trait, does nothing", () => {
  const r = play({ traits: [["user", 0, "teleport"]] });
  assert.deepEqual(r.delta.user, zero);
  assert.deepEqual(r.events, []);
});

test("empty slots take no part: team traits skip them and their delta stays 0", () => {
  const r = play({
    traits: [["user", 0, "floor-general"]],
    tweak: (rs) => {
      rs.user[3] = null;
      rs.user[4] = null;
    },
  });
  assert.deepEqual(r.delta.user, [2, 2, 2, 0, 0]);
});
