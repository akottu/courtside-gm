/**
 * Sealed List's finish: every GM's team plays every other in a best-of-7,
 * and the standings decide it. Series won first, then the point differential
 * over every game, then the better team rating. Place 1 is the champion.
 */
import { playTeamSeries } from "./tagTeam";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { playBracket, type BracketSeries, type GroupResults, type GroupState, type RoundRobinRow } from "./groupDraft";

export function playRoundRobin(state: GroupState): GroupResults {
  const n = state.seats.length;
  const ratings = state.seats.map((s) =>
    Number((teamStrength(s.roster) + chemistryBoost(s.roster, state.category)).toFixed(2)),
  );
  // Seeds as the bracket orders them: by team rating, then draft priority. The better seed has home court.
  const seeds = state.seats
    .map((_, i) => i)
    .sort((x, y) => ratings[y] - ratings[x] || state.priority.indexOf(x) - state.priority.indexOf(y));
  const seedOf = (seat: number) => seeds.indexOf(seat);
  const table: RoundRobinRow[] = state.seats.map((_, seat) => ({ seat, wins: 0, losses: 0, pointDiff: 0 }));
  const games: BracketSeries[] = [];
  for (let x = 0; x < n; x++)
    for (let y = x + 1; y < n; y++) {
      const [a, b] = seedOf(x) < seedOf(y) ? [x, y] : [y, x];
      const series = simulateSeries(state.seats[a].roster, state.seats[b].roster, state.category, `rr:${a}:${b}`);
      const winner = series.winner === "user" ? a : b;
      const diff = series.games.reduce((sum, g) => sum + g.userScore - g.cpuScore, 0);
      table[winner].wins++;
      table[winner === a ? b : a].losses++;
      table[a].pointDiff += diff;
      table[b].pointDiff -= diff;
      games.push({ a, b, series, winner });
    }
  const better = (p: RoundRobinRow, q: RoundRobinRow) =>
    q.wins - p.wins || q.pointDiff - p.pointDiff || ratings[q.seat] - ratings[p.seat];
  const order = [...table].sort(better);
  const place = state.seats.map(() => 0);
  order.forEach((row, i) => {
    const prev = order[i - 1];
    place[row.seat] = i > 0 && better(prev, row) === 0 ? place[prev.seat] : i + 1;
  });
  return { seeds, teamRatings: ratings, rounds: [], champion: order[0].seat, place, games, table: order };
}

/** GMs from the round robin's top who go on to Sealed List's playoffs. */
export const RR_PLAYOFF_TEAMS = 4;

/**
 * Sealed List's finish: the round robin, then its top four play a bracket
 * (1 v 4 and 2 v 3, then the final; the better round-robin finish has home
 * court). The champion wins the final; the places after it go by how far each
 * got (the final's loser 2nd, the semifinal losers 3rd and 4th by their
 * round-robin finish), then the round robin for everyone else. A group under
 * four plays the round robin alone.
 */
export function playRoundRobinPlayoffs(state: GroupState): GroupResults {
  const rr = playRoundRobin(state);
  const order = (rr.table ?? []).map((row) => row.seat);
  if (order.length < RR_PLAYOFF_TEAMS) return rr;
  const play = (a: number, b: number, tag: string): BracketSeries => {
    const series = simulateSeries(state.seats[a].roster, state.seats[b].roster, state.category, `rrpo:${tag}`);
    return { a, b, series, winner: series.winner === "user" ? a : b };
  };
  const loser = (s: BracketSeries) => (s.winner === s.a ? (s.b as number) : s.a);
  const semis = [play(order[0], order[3], "s1"), play(order[1], order[2], "s2")];
  // The final's home court goes to the better round-robin finish.
  const [fa, fb] = [semis[0].winner, semis[1].winner].sort((x, y) => order.indexOf(x) - order.indexOf(y));
  const final = play(fa, fb, "f");
  const out = [loser(semis[0]), loser(semis[1])].sort((x, y) => order.indexOf(x) - order.indexOf(y));
  const finish = [final.winner, loser(final), ...out, ...order.slice(RR_PLAYOFF_TEAMS)];
  const place = state.seats.map(() => 0);
  finish.forEach((seat, i) => (place[seat] = i + 1));
  return { ...rr, seeds: order, rounds: [semis, [final]], champion: final.winner, place };
}

/**
 * How a group game's finished draft is played out: Sealed List's round robin
 * and playoffs, Read the Room's round robin, Tag Team's series, or the bracket.
 */
export function playGroupFinish(mode: string, state: GroupState): GroupResults {
  if (state.teams) return playTeamSeries(state); // Tag Team: the two teams' best-of-7
  if (mode === "sealed-list") return playRoundRobinPlayoffs(state);
  // Read the Room, like Playoff Run, ends in a seeded playoff bracket.
  return playBracket(state);
}
