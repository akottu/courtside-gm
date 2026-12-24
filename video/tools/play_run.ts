// Plays a solo run mode on the real engine with the scripted bidder of play_mode.ts, many times, and keeps the
// runs that make a trailer: Cinderella runs that win the title, the longest Gauntlet and Survivor runs.
// From the repo root:
//   npx tsx video/tools/play_run.ts <gauntlet|cinderella|survivor> <runs> <out.json> [pool]
import {
  advanceAfterReveal,
  awardNextFreePlayer,
  canUserBid,
  cpuActionFor,
  flipPerspective,
  createModeDraft,
  placeUserPick,
  submitUserAction,
  type DraftState,
} from "@/domain/draft/draft";
import { drawPool } from "@/domain/players/pools";
import { seedBrowserGame } from "@/domain/rng";
import { simulateScoredSeries, simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { SOLO_GAUNTLET_TIERS, soloGauntletTierIndex } from "@/domain/modes/soloGauntlet";
import {
  CINDERELLA_ROUNDS,
  CINDERELLA_WINS_NEEDED,
  cinderellaBracket,
  yourFacility,
  teamLabel,
} from "@/domain/modes/cinderella";
import {
  replacementChoices,
  retiringSlot,
  signReplacement,
  survivorFreeAgents,
  survivorLevel,
  survivorOpponent,
  survivorStrength,
  survivorTarget,
} from "@/domain/modes/survivor";
import { getPool } from "@/domain/players/pools";
import type { Player, Roster } from "@/domain/types";
import { writeFileSync } from "node:fs";

const [MODE, N = "100", OUT = "/tmp/runs.json", POOL_ARG] = process.argv.slice(2);
const POOLS = [
  "nba-75",
  "2k-covers",
  "finals-mvps",
  "clutch",
  "goat-debate",
  "hall-of-fame",
  "fan-favorites",
  "1990s-stars",
];
const SLOTS = ["PG", "SG", "SF", "PF", "C"];
const info = (p: Player) => ({ name: p.name, rating: p.rating, pos: p.positions, team: p.teams[0], season: p.season });

let jitterK = 0;
function value(d: DraftState, p: Player) {
  const open = d.userRoster.filter((s) => !s).length;
  const per = d.userBudget / Math.max(1, open);
  if (open === 1) return d.userBudget;
  const k = p.rating >= 96 ? 1.8 : p.rating >= 93 ? 1.3 : p.rating >= 90 ? 0.9 : 0.45;
  const j = (((Math.sin(++jitterK * 12.9898) * 43758.5453) % 1) + 1) % 1;
  return Math.max(0, Math.round(per * k * (0.8 + 0.5 * j)));
}
// One draft played out with the scripted bidder: the rounds and the finished draft.
function draft(d: DraftState) {
  const rounds: Record<string, unknown>[] = [];
  for (let guard = 0; d.phase !== "done" && guard < 300; guard++) {
    if (d.phase === "bidding" && d.currentPlayer) {
      const p = d.currentPlayer;
      const before = { you: d.userBudget, them: d.cpuBudget };
      // USER_BRAIN=<level>: you bid as that CPU level would (the bots' way: the brain on a flipped view).
      const brain = process.env.USER_BRAIN;
      const a = brain ? cpuActionFor(flipPerspective(d), brain as never) : null;
      d = !canUserBid(d)
        ? submitUserAction(d, { passed: true })
        : a
          ? submitUserAction(
              d,
              a.passed ? { passed: true } : { passed: false, amount: Math.min(a.amount, d.userBudget) },
            )
          : submitUserAction(d, { passed: false, amount: Math.min(value(d, p), d.userBudget) });
      if (d.phase === "revealing" && d.reveal) {
        const rv = d.reveal;
        rounds.push({
          ...info(rv.player),
          userBid: rv.userBid,
          cpuBid: rv.cpuBid,
          userPassed: rv.userPassed,
          cpuPassed: rv.cpuPassed,
          winner: rv.winner,
          tie: rv.tie,
          paid: rv.amountPaid,
          before,
        });
      }
    } else if (d.phase === "revealing") d = advanceAfterReveal(d);
    else if (d.phase === "auto-awarding") d = awardNextFreePlayer(d);
    else if (d.phase === "placing") d = placeUserPick(d, (d.placementOptions ?? [0])[0]);
    else break;
  }
  return { d, rounds };
}
const roster = (r: Roster) =>
  Object.fromEntries(r.map((e, i) => [SLOTS[i], e && { ...info(e.player), paid: e.paid, auto: !!e.auto }]));
const power = (r: Roster, cat: string) => Math.round((teamStrength(r) + chemistryBoost(r, cat)) * 10) / 10;
const games = (s: { games: { userScore: number; cpuScore: number }[] }) =>
  s.games.map((g) => [g.userScore, g.cpuScore]);

function gauntlet(seed: string) {
  const stages = [];
  for (let round = 1; round <= 40; round++) {
    const tier = SOLO_GAUNTLET_TIERS[soloGauntletTierIndex(round)];
    seedBrowserGame(`${seed}-r${round}`);
    const pool = POOL_ARG ?? POOLS[(round * 7 + seed.length) % POOLS.length];
    const { d, rounds } = draft(createModeDraft({ category: pool, pool: drawPool(pool), difficulty: tier.difficulty }));
    if (d.phase !== "done") return null;
    const s = simulateScoredSeries(d.userRoster, d.cpuRoster, d.category, `gnt-r${round}`);
    const won = s.winner === "user";
    stages.push({
      round,
      label: `${tier.name}`,
      level: tier.difficulty,
      pool,
      rounds,
      user: roster(d.userRoster),
      cpu: roster(d.cpuRoster),
      us: power(d.userRoster, d.category),
      cs: power(d.cpuRoster, d.category),
      games: games(s),
      won,
    });
    if (!won) break;
  }
  return { seed, mode: MODE, stages };
}

function cinderella(seed: string) {
  const results: { userWins: number; cpuWins: number; userScore?: number; cpuScore?: number }[] = [];
  const stages = [];
  for (let round = 1; round <= CINDERELLA_ROUNDS.length; round++) {
    const b = cinderellaBracket(seed, results);
    const opp = b.opponent;
    if (!opp?.level) break;
    seedBrowserGame(`${seed}-r${b.yourRound}`);
    const pool = POOL_ARG ?? POOLS[(round * 5 + seed.length) % POOLS.length];
    const { d, rounds } = draft(createModeDraft({ category: pool, pool: drawPool(pool), difficulty: opp.level }));
    if (d.phase !== "done") return null;
    const s = simulateSeries(d.userRoster, d.cpuRoster, d.category, `cin-r${round}`, {
      winsNeeded: CINDERELLA_WINS_NEEDED,
    });
    const g = s.games[s.games.length - 1];
    results.push({ userWins: s.userWins, cpuWins: s.cpuWins, userScore: g.userScore, cpuScore: g.cpuScore });
    const won = s.winner === "user";
    stages.push({
      round,
      label: CINDERELLA_ROUNDS[round - 1].name,
      opp: teamLabel(opp),
      seed: opp.seed,
      level: opp.level,
      facility: yourFacility(round - 1).name,
      theirFacility: opp.facility.name,
      pool,
      rounds,
      user: roster(d.userRoster),
      cpu: roster(d.cpuRoster),
      us: power(d.userRoster, d.category),
      cs: power(d.cpuRoster, d.category),
      games: games(s),
      won,
    });
    if (!won) break;
  }
  return { seed, mode: MODE, stages };
}

function survivor(seed: string) {
  seedBrowserGame(seed);
  const poolId = POOL_ARG ?? "nba-75";
  const pool = drawPool(poolId);
  const fa = survivorFreeAgents(poolId, pool);
  const { d, rounds } = draft(createModeDraft({ category: poolId, pool, difficulty: survivorLevel(1) }));
  if (d.phase !== "done") return null;
  let yours: Roster = d.userRoster;
  const taken: number[] = [];
  const stages = [];
  for (let round = 1; round <= 30; round++) {
    const opp =
      round === 1
        ? d.cpuRoster
        : survivorOpponent(round, poolId, seed, survivorTarget(survivorStrength(yours, poolId), round));
    seedBrowserGame(`${seed}:series:${round}`);
    const s = simulateSeries(yours, opp, poolId, `srv-r${round}`);
    const won = s.winner === "user";
    const stage: Record<string, unknown> = {
      round,
      label: `Round ${round}`,
      level: survivorLevel(round),
      rounds: round === 1 ? rounds : [],
      user: roster(yours),
      cpu: roster(opp),
      us: power(yours, poolId),
      cs: power(opp, poolId),
      games: games(s),
      won,
    };
    if (won) {
      const slot = retiringSlot(yours);
      const choices = replacementChoices(fa, taken);
      const pick = choices[0] ?? null;
      stage.retired = yours[slot] && info(yours[slot]!.player);
      stage.signed = pick && info(pick);
      if (pick) taken.push(pick.id);
      yours = pick ? signReplacement(yours, slot, pick) : yours.map((e, i) => (i === slot ? null : e));
    }
    stages.push(stage);
    if (!won) break;
  }
  return { seed, mode: MODE, pool: poolId, stages };
}

const out = [];
for (let i = 0; i < Number(N); i++) {
  const seed = `trailer-${MODE}-${i}`;
  let r;
  try {
    r = MODE === "gauntlet" ? gauntlet(seed) : MODE === "cinderella" ? cinderella(seed) : survivor(seed);
  } catch (e) {
    if (i === 0) console.error(e);
    continue;
  }
  if (!r) continue;
  const st = r.stages as { won: boolean; games: number[][] }[];
  const wins = st.filter((x) => x.won).length;
  const lastClose = st.length && Math.abs(st[st.length - 1].games.at(-1)![0] - st[st.length - 1].games.at(-1)![1]) <= 5;
  const title = MODE === "cinderella" && wins === CINDERELLA_ROUNDS.length;
  out.push({ score: wins + (title ? 20 : 0) + (lastClose ? 1 : 0), wins, ...r });
}
out.sort((a, b) => b.score - a.score);
writeFileSync(OUT, JSON.stringify(out.slice(0, 8), null, 1));
for (const r of out.slice(0, 5)) {
  console.log(`\n== ${r.seed} wins ${r.wins}`);
  for (const s of r.stages as Record<string, unknown>[])
    console.log(
      `  ${String(s.label).padEnd(14)} ${s.opp ?? s.level} ${s.us} vs ${s.cs} ${(s.games as number[][]).map((g) => g.join("-")).join(" ")} ${s.won ? "W" : "L"}${s.retired ? " retires " + (s.retired as { name: string }).name + " signs " + ((s.signed as { name: string } | null)?.name ?? "-") : ""}`,
    );
}
console.log(`\n${out.length} runs`);
