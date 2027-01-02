/**
 * Each CPU level's rating in the modes the head-to-head arena doesn't cover,
 * from the levels playing those modes with what they learned. Every fit pins
 * Legend at 2100 (as cpu-elo.ts does for the head-to-head modes) and adds its
 * mode to scripts/cpu/tuning/report.json for cpu-tuning-apply.ts.
 *
 *   N=40 npx tsx --conditions=react-server scripts/cpu/fit-ratings.ts sealed-list read-the-room cut \
 *     playoff-run tag-team solo-gauntlet cinderella survivor
 *
 * - sealed-list: groups of the seven levels and a second Starter hand in
 *   lists, then play the round robin and playoffs; every pair of seats is
 *   scored by who finished higher.
 * - read-the-room: the same eight draft one player at a time, each bidding
 *   for the middle, then the round robin; scored the same way.
 * - cut (The Cut, saved as "gauntlet"): the same eight, a draft each round
 *   against that round's CPU, the lowest team score cut; scored by who lasted longer.
 * - playoff-run: sixteen seats (two of each level, two more Starters) draft
 *   one pool round by round, then the bracket; scored by rounds survived.
 * - tag-team: two teams of two random levels draft and play their series;
 *   a team's strength is its two levels' average.
 * - solo-gauntlet: every pair of levels drafts Standard, and the higher team
 *   score takes the series (no luck, as in the Gauntlet).
 * - cinderella, survivor: you against the CPU, so each CPU level is rated
 *   against the seven levels playing your side (rated as in Standard): in
 *   Cinderella with the budget you'd have in the round that level is met; in
 *   Survivor with a team drafted once, against the fresh team that level drafts.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { CPU_TIER_IDS, generateCpuSealedList, type CpuTier } from "@/domain/cpu/cpu";
import { ELO_TARGETS } from "@/domain/cpu/arenaElo";
import { duelDraft } from "@/domain/cpu/cpuArena";
import { cpuGroupAction, groupBrainBid } from "@/domain/cpu/groupBrain";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { createModeDraft, pickSlotFromOptions } from "@/domain/draft/draft";
import { CINDERELLA_WINS_NEEDED, seedFacility, seedLevel, yourFacility } from "@/domain/modes/cinderella";
import { drawPool, getPool } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import {
  createGroupDraft,
  groupBidders,
  groupOwing,
  groupPlacementOptions,
  groupToPlace,
  placeGroupPick,
  playBracket,
  resolveGroupDraft,
  resolveGroupRound,
  startGroupRounds,
  type GroupAction,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { eliminationTier, gauntletRoundDraft, gauntletStrength } from "@/domain/pvp/groupGauntlet";
import { playGroupFinish } from "@/domain/pvp/groupRoundRobin";
import { RATING_SCALE } from "@/domain/pvp/rating";
import { createTagTeamDraft, playTeamSeries, teamCpuBid } from "@/domain/pvp/tagTeam";
import { random, withSeed } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import type { CategoryId, Roster } from "@/domain/types";
import { playBotDraft } from "@/domain/pvp/botPlay";

const N = Number(process.env.N ?? 40);
const REPORT = process.env.CPU_REPORT ?? "scripts/cpu/tuning/report.json";
const report: Record<string, { rating: Record<string, number>; games?: number; note?: string }> = existsSync(REPORT)
  ? JSON.parse(readFileSync(REPORT, "utf8"))
  : {};
const LEGEND = ELO_TARGETS.legend;
const expected = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / RATING_SCALE));
const tierIndex = (t: CpuTier) => CPU_TIER_IDS.indexOf(t);

/**
 * Fits ratings to scored pairs (a beat b: score in [0,1]) between entities,
 * entity k a level (tierOf[k]); levels with several entities share one rating.
 * Legend pinned at 2100.
 */
function fitLevels(results: { a: number[]; b: number[]; score: number }[]): Record<CpuTier, number> {
  const r = new Array(CPU_TIER_IDS.length).fill(0);
  const mean = (xs: number[]) => xs.reduce((s, x) => s + r[x], 0) / xs.length;
  // How many results each level is in, so each step moves a level by its average surprise.
  const weight = new Array(r.length).fill(0);
  for (const { a, b } of results) for (const x of [...a, ...b]) weight[x]++;
  // Results clipped away from a sure thing, so a level that always wins doesn't run off.
  for (let it = 0; it < 3000; it++) {
    const grad = new Array(r.length).fill(0);
    for (const { a, b, score } of results) {
      const e = expected(mean(a), mean(b));
      const want = Math.min(0.98, Math.max(0.02, score));
      for (const x of a) grad[x] += want - e;
      for (const x of b) grad[x] -= want - e;
    }
    for (let i = 0; i < r.length; i++) if (weight[i]) r[i] += (300 * grad[i]) / weight[i];
  }
  const top = r[r.length - 1];
  return Object.fromEntries(CPU_TIER_IDS.map((t, i) => [t, Math.round(r[i] - top + LEGEND)])) as Record<
    CpuTier,
    number
  >;
}

/** Every pair of seats, scored by who placed higher (lower place number; ties half). */
function pairsFromPlaces(levels: CpuTier[], place: number[]) {
  const out: { a: number[]; b: number[]; score: number }[] = [];
  for (let i = 0; i < levels.length; i++)
    for (let j = i + 1; j < levels.length; j++)
      out.push({
        a: [tierIndex(levels[i])],
        b: [tierIndex(levels[j])],
        score: place[i] < place[j] ? 1 : place[i] === place[j] ? 0.5 : 0,
      });
  return out;
}

const EIGHT: CpuTier[] = [...CPU_TIER_IDS, "starter"];

function placeAll(state: GroupState): GroupState {
  let s = state;
  for (let seat = 0; seat < s.seats.length; seat++)
    for (let guard = 0; guard < 10; guard++) {
      const entry = groupToPlace(s, seat);
      if (!entry) break;
      s = placeGroupPick(s, seat, pickSlotFromOptions(entry.player.positions, groupPlacementOptions(s, seat)));
    }
  return s;
}

function sealedGroups(mode: "sealed-list") {
  const out: { a: number[]; b: number[]; score: number }[] = [];
  for (let g = 0; g < N; g++)
    out.push(
      ...withSeed(`fit:${mode}:${g}`, () => {
        const levels = EIGHT.map((_, i) => EIGHT[(i + g) % EIGHT.length]);
        const category = pickRandomPool(levels.length * 5) as CategoryId;
        const members = levels.map((t, i) => ({ userId: `s${i}`, name: t }));
        const start = createGroupDraft(category, getPool(category), members, undefined);
        const lists = start.seats.map((_, seat) => generateCpuSealedList(start, seat, levels[seat]));
        return pairsFromPlaces(levels, playGroupFinish(mode, resolveGroupDraft(start, lists)).place);
      }),
    );
  return out;
}

/** Read the Room: the eight draft one player at a time, each bidding for the middle, then the round robin. */
function roomGroups() {
  const out: { a: number[]; b: number[]; score: number }[] = [];
  for (let g = 0; g < N; g++)
    out.push(
      ...withSeed(`fit:room:${g}`, () => {
        const levels = EIGHT.map((_, i) => EIGHT[(i + g) % EIGHT.length]);
        const category = pickRandomPool(levels.length * 5) as CategoryId;
        const members = levels.map((t, i) => ({ userId: `s${i}`, name: t }));
        let s = placeAll(startGroupRounds(createGroupDraft(category, getPool(category), members, "median")));
        for (let guard = 0; guard < 400 && !s.done; guard++) {
          const actions: Record<number, GroupAction> = {};
          for (const seat of groupOwing(s)) actions[seat] = cpuGroupAction(s, seat, levels[seat]);
          s = placeAll(resolveGroupRound(s, actions));
        }
        process.stderr.write(`room ${g + 1}/${N}\r`);
        return pairsFromPlaces(levels, playGroupFinish("read-the-room", s).place);
      }),
    );
  return out;
}

function cut() {
  const out: { a: number[]; b: number[]; score: number }[] = [];
  for (let g = 0; g < N; g++) {
    const levels = EIGHT.map((_, i) => EIGHT[(i + g) % EIGHT.length]);
    const lasted = new Array(levels.length).fill(0);
    let alive = levels.map((_, i) => i);
    for (let round = 1; alive.length > 1; round++) {
      const spec = withSeed(`fit:cut:${g}:${round}`, () => ({
        category: pickRandomPool(10),
        difficulty: eliminationTier(alive.length, levels.length).difficulty,
      }));
      const score = alive.map((seat) =>
        withSeed(`fit:cut:${g}:${round}:${seat}`, () => {
          const d = playBotDraft(gauntletRoundDraft(spec), levels[seat]);
          return gauntletStrength(d.userRoster, d.category);
        }),
      );
      const cutSeat = alive[score.indexOf(Math.min(...score))];
      alive.forEach((seat) => (lasted[seat] = round));
      alive = alive.filter((s) => s !== cutSeat);
    }
    lasted[alive[0]] += 1;
    out.push(
      ...pairsFromPlaces(
        levels,
        lasted.map((x) => -x),
      ),
    );
    process.stderr.write(`cut ${g + 1}/${N}\r`);
  }
  return out;
}

function playoffRun() {
  const SIXTEEN: CpuTier[] = [...CPU_TIER_IDS.flatMap((t) => [t, t]), "starter", "starter"];
  const out: { a: number[]; b: number[]; score: number }[] = [];
  for (let g = 0; g < N; g++) {
    out.push(
      ...withSeed(`fit:pr:${g}`, () => {
        const levels = SIXTEEN.map((_, i) => SIXTEEN[(i + g) % SIXTEEN.length]);
        const category = pickRandomPool(levels.length * 5) as CategoryId;
        const members = levels.map((t, i) => ({ userId: `s${i}`, name: t }));
        let s = placeAll(startGroupRounds(createGroupDraft(category, getPool(category), members)));
        for (let guard = 0; guard < 600 && !s.done; guard++) {
          const actions: Record<number, GroupAction> = {};
          for (const seat of groupBidders(s)) actions[seat] = groupBrainBid(s, seat, levels[seat]);
          s = placeAll(resolveGroupRound(s, actions));
        }
        const results = playBracket(s);
        const rounds = levels.map(() => 0);
        results.rounds.forEach((round, r) =>
          round.forEach((m) => {
            if (m.winner !== null) rounds[m.winner] = Math.max(rounds[m.winner], r + 1);
          }),
        );
        if (results.champion !== null) rounds[results.champion] += 1;
        return pairsFromPlaces(
          levels,
          rounds.map((x) => -x),
        );
      }),
    );
    process.stderr.write(`playoff-run ${g + 1}/${N}\r`);
  }
  return out;
}

function tagTeam() {
  const out: { a: number[]; b: number[]; score: number }[] = [];
  for (let g = 0; g < N * 4; g++)
    out.push(
      withSeed(`fit:tag:${g}`, () => {
        const levels = [0, 1, 2, 3].map((k) => CPU_TIER_IDS[Math.floor(random(`lvl:${k}`) * CPU_TIER_IDS.length)]);
        const teams = [0, 0, 1, 1];
        const category = pickRandomPool(10) as CategoryId;
        const members = levels.map((t, i) => ({ userId: `s${i}`, name: t, team: teams[i] }));
        let s = placeAll(startGroupRounds(createTagTeamDraft(category, getPool(category), members)));
        for (let guard = 0; guard < 400 && !s.done; guard++) {
          const actions: Record<number, GroupAction> = {};
          for (const seat of groupBidders(s))
            actions[seat] = teamCpuBid(s, seat, (view, team) => groupBrainBid(view, team, levels[seat]));
          s = placeAll(resolveGroupRound(s, actions));
        }
        const won = playTeamSeries(s).place[0] === 1;
        return {
          a: [tierIndex(levels[0]), tierIndex(levels[1])],
          b: [tierIndex(levels[2]), tierIndex(levels[3])],
          score: won ? 1 : 0,
        };
      }),
    );
  return out;
}

function soloGauntlet() {
  const tenths = (x: number) => Math.round(x * 10);
  const takes = (u: Roster, c: Roster, cat: string) => {
    const uc = chemistryBoost(u, cat);
    const cc = chemistryBoost(c, cat);
    const a = tenths(teamStrength(u) + uc);
    const b = tenths(teamStrength(c) + cc);
    return a !== b ? Number(a > b) : tenths(uc) !== tenths(cc) ? Number(tenths(uc) > tenths(cc)) : 1;
  };
  const out: { a: number[]; b: number[]; score: number }[] = [];
  for (let i = 0; i < CPU_TIER_IDS.length; i++)
    for (let j = i + 1; j < CPU_TIER_IDS.length; j++)
      for (let g = 0; g < N; g++) {
        const [x, y] = g % 2 === 0 ? [i, j] : [j, i];
        const d = duelDraft("standard", CPU_TIER_IDS[x], CPU_TIER_IDS[y], `fit:sg:${i}:${j}:${g}`);
        out.push({ a: [x], b: [y], score: takes(d.userRoster, d.cpuRoster, d.category) });
      }
  return out;
}

/** A CPU level's rating from its results against the seven levels on your side, rated as in Standard. */
function againstYou(mode: string, play: (you: CpuTier, cpu: CpuTier, seed: string) => number): Record<CpuTier, number> {
  const standard = report.standard?.rating;
  if (!standard) throw new Error("fit Standard first (cpu-elo.ts standard): your side is rated as in Standard");
  return Object.fromEntries(
    CPU_TIER_IDS.map((cpu) => {
      const games: { you: number; score: number }[] = [];
      for (const you of CPU_TIER_IDS)
        for (let g = 0; g < Math.max(4, Math.round(N / 2)); g++)
          games.push({ you: standard[you], score: play(you, cpu, `fit:${mode}:${you}:${cpu}:${g}`) });
      // The rating that best explains these results against your side's known ratings.
      let r = standard[cpu];
      for (let it = 0; it < 400; it++) {
        const grad = games.reduce((s, x) => s + (1 - x.score) - expected(r, x.you), 0);
        r += (grad / games.length) * 400;
      }
      process.stderr.write(`${mode} ${cpu}: ${Math.round(r)}\n`);
      return [cpu, Math.round(r)];
    }),
  ) as Record<CpuTier, number>;
}

/** Cinderella: a full-budget draft against the level, then one game, your starting gym against the seed's facilities. */
function cinderella(you: CpuTier, cpu: CpuTier, seed: string): number {
  const opponentSeed = Math.max(1, [...Array(16)].findIndex((_, i) => seedLevel(i + 1) === cpu) + 1);
  return withSeed(seed, () => {
    const id = pickRandomPool();
    const d = playBotDraft(createModeDraft({ category: id, pool: drawPool(id), difficulty: cpu }), you);
    const s = simulateSeries(d.userRoster, d.cpuRoster, d.category, `${seed}:s`, {
      winsNeeded: CINDERELLA_WINS_NEEDED,
    });
    return s.winner === "user" ? 1 : 0;
  });
}

/** Survivor: your side's team, drafted once against a Starter, against the fresh team this level drafts. */
function survivor(you: CpuTier, cpu: CpuTier, seed: string): number {
  return withSeed(seed, () => {
    const id = pickRandomPool(20);
    const mine = playBotDraft(createModeDraft({ category: id, pool: drawPool(id), difficulty: "starter" }), you);
    // The fresh team this level drafts (src/domain/modes/survivor survivorOpponent), at this level.
    const opp = duelDraft("standard", cpu, "rookie", `${seed}:opp`, pickRandomPool()).userRoster;
    return simulateSeries(mine.userRoster, opp, id, `${seed}:s`).winner === "user" ? 1 : 0;
  });
}

const FITS: Record<string, () => Record<CpuTier, number>> = {
  "sealed-list": () => fitLevels(sealedGroups("sealed-list")),
  "read-the-room": () => fitLevels(roomGroups()),
  cut: () => fitLevels(cut()),
  "playoff-run": () => fitLevels(playoffRun()),
  "tag-team": () => fitLevels(tagTeam()),
  "solo-gauntlet": () => fitLevels(soloGauntlet()),
  cinderella: () => againstYou("cinderella", cinderella),
  survivor: () => againstYou("survivor", survivor),
};
/** The rating each fit is saved as (public.cpu_ratings.mode): The Cut is rated as "gauntlet". */
const SAVED_AS: Record<string, string> = { cut: "gauntlet" };

for (const name of process.argv.slice(2)) {
  const fit = FITS[name];
  if (!fit) throw new Error(`no fit for ${name}`);
  const t0 = Date.now();
  const rating = fit();
  report[SAVED_AS[name] ?? name] = { rating, games: N };
  writeFileSync(REPORT, JSON.stringify(report, null, 2));
  console.log(`${name} (${((Date.now() - t0) / 1000).toFixed(0)}s): ${JSON.stringify(rating)}`);
}
