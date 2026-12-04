/**
 * Tag Team: two teams of GMs (2v2, 3v4, any split up to eight GMs) draft one
 * shared 5-man roster each, then play a best-of-7. Each team gets the same
 * TAG_TEAM_BUDGET, split evenly between its GMs (so a 3v4 is fair per team).
 * Players come up one at a time; every GM bids from their own share, the
 * team's bid is the total of its GMs' bids, the higher total wins, and each
 * GM pays what they bid. Ties and double passes work as in any group draft
 * (src/domain/pvp/groupDraft: the priority list), and once one team is full
 * the rest of the pool goes to the other for free. Teammates talk it over in
 * their team's own chat.
 */
import { shuffle } from "@/domain/players/categories";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { ROSTER_SIZE, STARTING_BUDGET, type CategoryId, type Player, type Roster } from "@/domain/types";
import { drawGroupPool, type GroupAction, type GroupResults, type GroupState } from "./groupDraft";

/** What each team has to spend, split between its GMs. */
export const TAG_TEAM_BUDGET = 100;
/** Tag Team is always two teams. */
export const TAG_TEAM_COUNT = 2;
/** An Online Tag Team lobby: 2v2. */
export const TAG_ONLINE_SIZE = 4;

/** Each GM's share of the team's money: even, with any spare dollars to the first GMs. */
export function teamShares(gms: number): number[] {
  if (!Number.isInteger(gms) || gms < 1) return [];
  const base = Math.floor(TAG_TEAM_BUDGET / gms);
  return Array.from({ length: gms }, (_, i) => base + (i < TAG_TEAM_BUDGET - base * gms ? 1 : 0));
}

/** Whether a team split can be played: two teams, at least one GM on each. */
export function validTeams(teams: readonly number[]): boolean {
  return teams.length >= 2 && teams.every((t) => t === 0 || t === 1) && teams.includes(0) && teams.includes(1);
}

/** The seats on `team`, in seat order. */
export const teamSeats = (state: Pick<GroupState, "teams">, team: number): number[] =>
  (state.teams ?? []).map((t, seat) => (t === team ? seat : -1)).filter((seat) => seat >= 0);

/** A team's money left: its GMs' together. */
export const teamMoney = (state: GroupState, team: number): number =>
  teamSeats(state, team).reduce((sum, seat) => sum + state.seats[seat].budget, 0);

/** A team's shared roster (every GM on it holds the same copy). */
export const teamRoster = (state: GroupState, team: number): Roster =>
  state.seats[teamSeats(state, team)[0]]?.roster ?? Array(ROSTER_SIZE).fill(null);

/**
 * A fresh Tag Team draft: a pool of five players per team, each GM's share of
 * the team's money, an empty shared roster per team and a random priority list.
 * `members` say which team (0 or 1) each GM is on. Call inside withSeed.
 */
export function createTagTeamDraft(
  category: CategoryId,
  players: Player[],
  members: { userId: string; name: string; team: number }[],
): GroupState {
  const teams = members.map((m) => m.team);
  if (!validTeams(teams)) throw new Error("Tag Team needs two teams with at least one GM each.");
  const shares = [0, 1].map((t) => teamShares(teams.filter((x) => x === t).length));
  const used = [0, 0];
  return {
    category,
    pool: drawGroupPool(category, players, TAG_TEAM_COUNT),
    seats: members.map((m) => ({
      userId: m.userId,
      name: m.name,
      budget: shares[m.team][used[m.team]++],
      roster: Array(ROSTER_SIZE).fill(null),
    })),
    priority: shuffle(
      members.map((_, i) => i),
      "priority",
    ),
    history: [],
    done: false,
    teams,
  };
}

/**
 * The draft as one bidder per team, for the CPU's judgement: each team one
 * seat with its shared roster and its money scaled to a standard $25 draft
 * (the CPU brain is tuned for that).
 */
export function teamsAsSeats(state: GroupState): GroupState {
  const scale = STARTING_BUDGET / TAG_TEAM_BUDGET;
  const seats = [0, 1].map((team) => ({
    userId: `team-${team}`,
    name: `Team ${team + 1}`,
    budget: Math.floor(teamMoney(state, team) * scale),
    roster: teamRoster(state, team),
  }));
  const priority = Array.from(new Set(state.priority.map((seat) => state.teams![seat])));
  return { ...state, seats, priority, teams: undefined };
}

/**
 * A CPU GM's bid on the player up: what the CPU would bid for the whole team
 * (on the team-as-one-seat view), scaled back up, of which it puts in its own
 * share, by how much of the team's money it holds.
 */
export function teamCpuBid(
  state: GroupState,
  seat: number,
  teamBid: (view: GroupState, teamSeat: number) => GroupAction,
): GroupAction {
  const team = state.teams?.[seat];
  const budget = state.seats[seat]?.budget ?? 0;
  if (team === undefined) return { passed: true, amount: 0 };
  if (budget <= 0) return { passed: false, amount: 0 };
  const whole = teamBid(teamsAsSeats(state), team);
  if (whole.passed) return whole;
  const total = Math.max(1, teamMoney(state, team));
  const mine = Math.round(((whole.amount * TAG_TEAM_BUDGET) / STARTING_BUDGET) * (budget / total));
  return { passed: false, amount: Math.max(0, Math.min(budget, mine)) };
}

/**
 * Plays the finished teams' best-of-7. Every GM on the winning team finishes
 * 1st, the others 2nd; the series is told from team 1's side. Call inside withSeed.
 */
export function playTeamSeries(state: GroupState): GroupResults {
  const rosters = [teamRoster(state, 0), teamRoster(state, 1)];
  const strength = rosters.map((r) => Number((teamStrength(r) + chemistryBoost(r, state.category)).toFixed(2)));
  const series = simulateSeries(rosters[0], rosters[1], state.category, "tag-team");
  const winner = series.winner === "user" ? 0 : 1;
  const [a, b] = [teamSeats(state, 0)[0], teamSeats(state, 1)[0]];
  return {
    seeds: [a, b],
    teamRatings: state.seats.map((_, seat) => strength[state.teams![seat]]),
    rounds: [[{ a, b, series, winner: winner === 0 ? a : b }]],
    champion: winner === 0 ? a : b,
    place: state.seats.map((_, seat) => (state.teams![seat] === winner ? 1 : 2)),
  };
}
