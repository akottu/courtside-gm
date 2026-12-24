// Replays a month of Franchise of the Month claims (read from the database with a select; never written) through
// the engine's own claim rules, for the trailer: each claim's player, the price he was listed at and paid, who
// made way, the team's power after it. From the repo root:
//   npx tsx video/tools/play_franchise.ts <lots.json> <month> <out.json>
import { franchiseMoney, franchisePlayer, franchiseScore, franchiseSeats, planClaim } from "@/domain/modes/franchise";
import { coachById } from "@/domain/modes/franchiseCoach";
import type { Player } from "@/domain/types";
import { readFileSync, writeFileSync } from "node:fs";

const [IN, MONTH, OUT] = process.argv.slice(2);
const data = JSON.parse(readFileSync(IN, "utf8")) as {
  checkins: number[];
  lots: {
    player_id: number | null;
    season: number | null;
    coach: string | null;
    tier: string;
    start: number;
    paid: number;
    listed: string;
    claimed: string;
  }[];
};
let roster: Player[] = [];
let coach = null as ReturnType<typeof coachById>;
let spent = 0;
const steps = [];
for (const l of data.lots) {
  const day = new Date(l.claimed).getUTCDate();
  let cut: string | null = null;
  let who: Record<string, unknown>;
  if (l.coach) {
    coach = coachById(l.coach);
    who = { coach: coach?.name ?? l.coach };
  } else {
    const p = franchisePlayer(l.player_id!, l.season);
    if (!p) continue;
    const plan = planClaim(roster, p, MONTH, coach);
    if (!plan) {
      who = { name: p.name, refused: true };
    } else {
      roster = plan.roster;
      cut = plan.cut?.name ?? null;
      who = { name: p.name, rating: p.rating, season: p.season, team: p.teams[0], pos: p.positions };
    }
  }
  spent += l.paid;
  const shown = data.checkins.filter((d) => d <= day - 1).length;
  const money = franchiseMoney(0, shown, spent);
  const power = franchiseScore(roster, money, MONTH, coach);
  // Where everyone sits (Full GM's 13 seats: PG..C, then 6th..13th); fillers left out.
  const seats = franchiseSeats(roster, MONTH, coach).map((e) => (e && e.player.id < 90000 ? e.player.name : null));
  steps.push({
    day,
    tier: l.tier,
    start: l.start,
    paid: l.paid,
    cut,
    money,
    power,
    size: roster.length,
    seats,
    ...who,
  });
}
writeFileSync(
  OUT,
  JSON.stringify(
    {
      steps,
      roster: roster.map((p) => ({
        name: p.name,
        rating: p.rating,
        season: p.season,
        team: p.teams[0],
        pos: p.positions,
      })),
      coach: coach?.name,
    },
    null,
    1,
  ),
);
for (const s of steps) console.log(JSON.stringify(s));
