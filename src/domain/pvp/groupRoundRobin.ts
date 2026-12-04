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

/** How a group game's finished draft is played out: Sealed List's and Read the Room's round robin, or the bracket. */
export function playGroupFinish(mode: string, state: GroupState): GroupResults {
  if (state.teams) return playTeamSeries(state); // Tag Team: the two teams' best-of-7
  return mode === "sealed-list" || mode === "read-the-room" ? playRoundRobin(state) : playBracket(state);
}
