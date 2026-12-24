// Plays Playoff Run on the real engine (you and the page's 15 CPU GMs on one 80-player board, then the
// 16-team bracket), you bidding as a CPU level would, and keeps the runs that win the title. From the repo root:
//   USER_BRAIN=legend npx tsx video/tools/play_playoff.ts <runs> <out.json>
import { groupBrainBid } from "@/domain/cpu/groupBrain";
import { pickSlotFromOptions } from "@/domain/draft/draft";
import {
  createGroupDraft,
  groupBidders,
  groupCurrentPlayer,
  groupPlacementOptions,
  groupToPlace,
  placeGroupPick,
  playBracket,
  resolveGroupRound,
  startGroupRounds,
  type GroupAction,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { getPool } from "@/domain/players/pools";
import { seedBrowserGame } from "@/domain/rng";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import type { CategoryId } from "@/domain/types";
import { writeFileSync } from "node:fs";

const [N = "40", OUT = "/tmp/playoff.json"] = process.argv.slice(2);
const ME = 0;
const BRAIN = (process.env.USER_BRAIN ?? "legend") as CpuDifficulty;
const CPU_GMS: { name: string; difficulty: CpuDifficulty }[] = [
  { name: "Rivera", difficulty: "rookie" },
  { name: "Mbeki", difficulty: "rookie" },
  { name: "Okafor", difficulty: "pro" },
  { name: "Halvorsen", difficulty: "pro" },
  { name: "Lindqvist", difficulty: "starter" },
  { name: "Moreau", difficulty: "starter" },
  { name: "Brooks", difficulty: "all-star" },
  { name: "Castellanos", difficulty: "all-star" },
  { name: "Tanaka", difficulty: "superstar" },
  { name: "Novak", difficulty: "superstar" },
  { name: "Delgado", difficulty: "hall-of-fame" },
  { name: "Achebe", difficulty: "hall-of-fame" },
  { name: "Whitfield", difficulty: "legend" },
  { name: "Kowalski", difficulty: "legend" },
  { name: "Sato", difficulty: "legend" },
];
const POOLS = (process.env.POOLS ?? "hall-of-fame,all-nba,all-stars").split(",");
const SLOTS = ["PG", "SG", "SF", "PF", "C"];
const ROUND_NAMES = ["Round of 16", "Quarterfinals", "Semifinals", "Finals"];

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
function actions(state: GroupState): Record<number, GroupAction> {
  if (!groupCurrentPlayer(state)) return {};
  const a: Record<number, GroupAction> = {};
  for (const seat of groupBidders(state))
    a[seat] = groupBrainBid(state, seat, seat === ME ? BRAIN : CPU_GMS[seat - 1].difficulty);
  return a;
}
const info = (p: { name: string; rating: number; positions: string[]; teams: string[]; season: number }) => ({
  name: p.name,
  rating: p.rating,
  pos: p.positions,
  team: p.teams[0],
  season: p.season,
});

const out = [];
for (let i = 0; i < Number(N); i++) {
  const seed = `trailer-playoff-${process.env.SEED0 ?? ""}${i}`;
  seedBrowserGame(seed);
  const category = POOLS[i % POOLS.length] as CategoryId;
  const members = [{ userId: "you", name: "You" }, ...CPU_GMS.map((g, k) => ({ userId: `cpu-${k}`, name: g.name }))];
  let s = placeAll(startGroupRounds(createGroupDraft(category, getPool(category), members)));
  for (let guard = 0; guard < 600 && !s.done; guard++) s = placeAll(resolveGroupRound(s, actions(s)));
  if (!s.done) continue;
  const r = playBracket(s);
  const mine = s.history.filter((h) => h.winner === ME);
  const roster = (seat: number) =>
    Object.fromEntries(s.seats[seat].roster.map((e, k) => [SLOTS[k], e && { ...info(e.player), paid: e.paid }]));
  const path = r.rounds.flatMap((round, ri) =>
    round
      .filter((b) => b.a === ME || b.b === ME)
      .map((b) => {
        const opp = b.a === ME ? b.b : b.a;
        const flip = b.a !== ME;
        const g = (b.series?.games ?? []).map((x) => (flip ? [x.cpuScore, x.userScore] : [x.userScore, x.cpuScore]));
        return {
          label: ROUND_NAMES[ri],
          opp,
          oppName: opp === null ? null : CPU_GMS[opp - 1].name,
          oppLevel: opp === null ? null : CPU_GMS[opp - 1].difficulty,
          oppSeed: opp === null ? null : r.seeds.indexOf(opp) + 1,
          games: g,
          won: b.winner === ME,
          cpu: opp === null ? null : roster(opp),
          cs: opp === null ? null : r.teamRatings[opp],
        };
      }),
  );
  out.push({
    seed,
    category,
    champion: r.champion === ME,
    mySeed: r.seeds.indexOf(ME) + 1,
    us: r.teamRatings[ME],
    picks: mine.map((h) => ({ ...info(h.player), paid: h.amountPaid, how: h.how })),
    user: roster(ME),
    path,
    score: (r.champion === ME ? 10 : 0) + r.seeds.indexOf(ME) * 0.3 + path.filter((p) => p.games.length === 7).length,
  });
}
out.sort((a, b) => b.score - a.score);
writeFileSync(OUT, JSON.stringify(out.slice(0, 8), null, 1));
for (const x of out.slice(0, 5)) {
  console.log(`\n== ${x.seed} ${x.category} seed ${x.mySeed} power ${x.us} champion ${x.champion}`);
  console.log("  picks", x.picks.map((p) => `${p.name} $${p.paid}`).join(", "));
  for (const p of x.path)
    console.log(
      `  ${p.label} vs (${p.oppSeed}) ${p.oppName} ${p.oppLevel} ${p.cs}: ${p.games.map((g) => g.join("-")).join(" ")} ${p.won ? "W" : "L"}`,
    );
}
console.log(`\n${out.filter((x) => x.champion).length} titles of ${out.length}`);
