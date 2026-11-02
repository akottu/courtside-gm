import { penaltyForSlot } from "./positionPenalty";
import { teamStrength, type GameResult, type SeriesResult } from "./simulation";
import { ROSTER_POSITIONS, ROSTER_SIZE } from "./types";
import type { Player, Roster, Side } from "./types";

// Shared between the results page (which builds the request) and the
// /api/recap route (which validates it and asks the LLM for a recap).
// The client sends only player IDs and scores; the server looks players up
// in its own dataset, so the endpoint can't be used as a general-purpose
// LLM proxy or fed arbitrary text.

export interface RecapRequest {
  userSlots: (number | null)[];
  cpuSlots: (number | null)[];
  games: { userScore: number; cpuScore: number }[];
}

const USER_HOME_GAMES = new Set([1, 2, 5, 7]);
const MIN_SCORE = 40;
const MAX_SCORE = 200;

export function buildRecapRequest(series: SeriesResult, userRoster: Roster, cpuRoster: Roster): RecapRequest {
  const ids = (roster: Roster) => roster.map((slot) => (slot ? slot.player.id : null));
  return {
    userSlots: ids(userRoster),
    cpuSlots: ids(cpuRoster),
    games: series.games.map((g) => ({ userScore: g.userScore, cpuScore: g.cpuScore })),
  };
}

function isScore(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= MIN_SCORE && n <= MAX_SCORE;
}

function parseRoster(slots: unknown, playersById: Map<number, Player>): Roster | null {
  if (!Array.isArray(slots) || slots.length !== ROSTER_SIZE) return null;
  const roster: Roster = [];
  for (const id of slots) {
    if (id === null) {
      roster.push(null);
      continue;
    }
    const player = typeof id === "number" ? playersById.get(id) : undefined;
    if (!player) return null;
    roster.push({ player, paid: 0, userBid: 0, cpuBid: 0 });
  }
  return roster;
}

// Rebuilds rosters and the series from a request, rejecting anything that
// couldn't have come from a real game (unknown players, ties, a series that
// doesn't end exactly when one side reaches four wins).
export function parseRecapRequest(
  body: unknown,
  players: Player[]
): { series: SeriesResult; userRoster: Roster; cpuRoster: Roster } | null {
  if (!body || typeof body !== "object") return null;
  const { userSlots, cpuSlots, games } = body as Partial<RecapRequest>;

  const playersById = new Map(players.map((p) => [p.id, p]));
  const userRoster = parseRoster(userSlots, playersById);
  const cpuRoster = parseRoster(cpuSlots, playersById);
  if (!userRoster || !cpuRoster) return null;

  if (!Array.isArray(games) || games.length < 4 || games.length > 7) return null;
  const results: GameResult[] = [];
  let userWins = 0;
  let cpuWins = 0;
  for (let i = 0; i < games.length; i++) {
    if (userWins === 4 || cpuWins === 4) return null; // games after the series ended
    const g = games[i];
    if (!g || !isScore(g.userScore) || !isScore(g.cpuScore) || g.userScore === g.cpuScore) return null;
    const userWin = g.userScore > g.cpuScore;
    if (userWin) userWins++;
    else cpuWins++;
    results.push({
      game: i + 1,
      userScore: g.userScore,
      cpuScore: g.cpuScore,
      userWin,
      userHomeCourt: USER_HOME_GAMES.has(i + 1),
    });
  }
  if (userWins !== 4 && cpuWins !== 4) return null;

  return {
    series: { games: results, userWins, cpuWins, winner: userWins === 4 ? "user" : "cpu" },
    userRoster,
    cpuRoster,
  };
}

function rosterFacts(roster: Roster) {
  return roster.map((slot, i) => {
    if (!slot) return { slot: ROSTER_POSITIONS[i], player: null };
    const { player } = slot;
    return {
      slot: ROSTER_POSITIONS[i],
      player: player.name,
      naturalPositions: player.positions,
      rating: player.rating,
      outOfPositionPenalty: penaltyForSlot(player.positions, i),
    };
  });
}

function sideName(side: Side): string {
  return side === "user" ? "your squad" : "the CPU";
}

// The structured facts the LLM writes from. Everything it's allowed to say
// comes from here; the prompt tells it not to invent anything else.
export function buildSeriesFacts(series: SeriesResult, userRoster: Roster, cpuRoster: Roster) {
  let userWins = 0;
  let cpuWins = 0;
  let maxWinnerDeficit = 0;
  const games = series.games.map((g) => {
    if (g.userWin) userWins++;
    else cpuWins++;
    const deficit = series.winner === "user" ? cpuWins - userWins : userWins - cpuWins;
    maxWinnerDeficit = Math.max(maxWinnerDeficit, deficit);
    return {
      game: g.game,
      yourSquad: g.userScore,
      cpu: g.cpuScore,
      winner: sideName(g.userWin ? "user" : "cpu"),
      homeCourt: sideName(g.userHomeCourt ? "user" : "cpu"),
      margin: Math.abs(g.userScore - g.cpuScore),
      seriesAfterGame: `your squad ${userWins}, the CPU ${cpuWins}`,
    };
  });

  return {
    seriesWinner: sideName(series.winner),
    finalSeries: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
    sweep: series.userWins === 0 || series.cpuWins === 0,
    winnerCameBackFromDown: maxWinnerDeficit > 0 ? `${maxWinnerDeficit} game(s)` : null,
    teamStrength: {
      yourSquad: Number(teamStrength(userRoster).toFixed(1)),
      cpu: Number(teamStrength(cpuRoster).toFixed(1)),
    },
    yourSquad: rosterFacts(userRoster),
    cpu: rosterFacts(cpuRoster),
    games,
  };
}
