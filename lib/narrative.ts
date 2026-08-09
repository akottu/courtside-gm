import { positionDistance, positionPenalty } from "./positionPenalty";
import { teamStrength } from "./simulation";
import type { GameResult, SeriesResult } from "./simulation";
import { ROSTER_POSITIONS } from "./types";
import type { Player, Roster, Side } from "./types";

const CLOSE_GAME_MARGIN = 5;
const BLOWOUT_MARGIN = 15;
// Two or more spots from a player's natural position (penalty >= 5) is
// significant enough to call out by name in the recap.
const SIGNIFICANT_PENALTY_THRESHOLD = 5;

function topPlayers(roster: Roster, count: number): Player[] {
  return roster
    .filter((s): s is NonNullable<typeof s> => s !== null)
    .map((s) => s.player)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, count);
}

function positionGroup(position: string): "guard" | "wing" | "big" {
  if (position === "PG" || position === "SG") return "guard";
  if (position === "PF" || position === "C") return "big";
  return "wing";
}

function unitLabel(players: Player[]): string {
  const groups = players.map((p) => positionGroup(p.positions[0]));
  if (groups.every((g) => g === "guard")) return "backcourt";
  if (groups.every((g) => g === "big")) return "frontcourt";
  return "duo";
}

function squadLabel(side: Side, possessive = false): string {
  if (side === "user") return possessive ? "your" : "your squad";
  return possessive ? "the CPU's" : "the CPU";
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function scoreline(g: GameResult): string {
  const hi = Math.max(g.userScore, g.cpuScore);
  const lo = Math.min(g.userScore, g.cpuScore);
  return `${hi}-${lo}`;
}

function wasComeback(games: GameResult[], winner: Side): boolean {
  let userWins = 0;
  let cpuWins = 0;
  for (const g of games) {
    if (g.userWin) userWins++;
    else cpuWins++;
    const winnerDeficit = winner === "user" ? cpuWins - userWins : userWins - cpuWins;
    if (winnerDeficit >= 2) return true;
  }
  return false;
}

interface Mismatch {
  idx: number;
  player: Player;
  penalty: number;
}

// Flags roster slots where the player is playing significantly out of
// position (e.g. a center at point guard), worst mismatch first.
function findMismatches(roster: Roster): Mismatch[] {
  const out: Mismatch[] = [];
  roster.forEach((entry, idx) => {
    if (!entry) return;
    const distance = positionDistance(entry.player.positions, ROSTER_POSITIONS[idx]);
    const penalty = positionPenalty(distance);
    if (penalty >= SIGNIFICANT_PENALTY_THRESHOLD) out.push({ idx, player: entry.player, penalty });
  });
  return out.sort((a, b) => b.penalty - a.penalty);
}

function mismatchSentence(side: Side, m: Mismatch): string {
  const cost = side === "cpu" ? "cost them dearly" : "cost you dearly";
  return `${squadLabel(side, true)} decision to slot ${m.player.name} (${m.player.positions.join("/")}) at ${
    ROSTER_POSITIONS[m.idx]
  } ${cost}, reducing his effectiveness significantly.`;
}

export function generateSeriesNarrative(series: SeriesResult, userRoster: Roster, cpuRoster: Roster): string {
  const winner = series.winner;
  const loser: Side = winner === "user" ? "cpu" : "user";
  const winnerRoster = winner === "user" ? userRoster : cpuRoster;
  const loserRoster = winner === "user" ? cpuRoster : userRoster;

  const winnerStars = topPlayers(winnerRoster, 2);
  const loserStar = topPlayers(loserRoster, 1)[0];

  const sweep = series.userWins === 4 && series.cpuWins === 0;
  const gettingSwept = series.cpuWins === 4 && series.userWins === 0;
  const isSweep = sweep || gettingSwept;

  const sentences: string[] = [];

  // 1. Opening: who carried the winner, by name and position.
  if (winnerStars.length >= 2) {
    const unit = unitLabel(winnerStars);
    sentences.push(
      `${squadLabel(winner, true)} ${unit} of ${winnerStars[0].name} (${winnerStars[0].positions.join("/")}) and ${
        winnerStars[1].name
      } (${winnerStars[1].positions.join("/")}) ${isSweep ? "dominated from start to finish" : "set the tone all series"}.`
    );
  } else if (winnerStars[0]) {
    sentences.push(
      `${winnerStars[0].name} (${winnerStars[0].positions.join("/")}) was the difference-maker for ${squadLabel(winner)}.`
    );
  }

  // 2. The primary game-flow explanation for the outcome.
  const strengthGap = teamStrength(winnerRoster) - teamStrength(loserRoster);
  const g1 = series.games[0];
  const g2 = series.games[1];
  const earlyLeader: Side | null = g1 && g2 && g1.userWin === g2.userWin ? (g1.userWin ? "user" : "cpu") : null;

  if (isSweep) {
    sentences.push(`${capitalize(squadLabel(winner))} swept the series, never trailing after Game 1.`);
  } else if (wasComeback(series.games, winner)) {
    sentences.push(
      `${squadLabel(loser, true)} squad grabbed an early lead, but ${squadLabel(winner)} clawed back to flip the series.`
    );
  } else if (earlyLeader === winner) {
    sentences.push(`${capitalize(squadLabel(winner))} raced out to a 2-0 lead and controlled the series from there.`);
  } else if (strengthGap >= 8) {
    sentences.push(`${capitalize(squadLabel(winner))} simply had more talent up and down the roster.`);
  } else if (strengthGap <= 3) {
    sentences.push("These two rosters were close to even on paper, so it came down to execution in the games themselves.");
  }

  // 3. Positional mismatch callout — a dedicated beat, independent of #2,
  // since it's a concrete cause worth naming on its own.
  const loserMismatches = findMismatches(loserRoster);
  if (loserMismatches.length > 0) {
    sentences.push(mismatchSentence(loser, loserMismatches[0]));
  }

  // 4. A notable blowout elsewhere in the series, if there was one.
  const finalGame = series.games[series.games.length - 1];
  const earlierBlowout = series.games
    .slice(0, -1)
    .filter((g) => Math.abs(g.userScore - g.cpuScore) >= BLOWOUT_MARGIN)
    .sort((a, b) => Math.abs(b.userScore - b.cpuScore) - Math.abs(a.userScore - a.cpuScore))[0];
  if (earlierBlowout) {
    const blowoutSide: Side = earlierBlowout.userWin ? "user" : "cpu";
    sentences.push(
      `${capitalize(squadLabel(blowoutSide))} blew the doors off in Game ${earlierBlowout.game}, winning ${scoreline(
        earlierBlowout
      )}.`
    );
  }

  // 5. How it actually ended.
  const finalMargin = Math.abs(finalGame.userScore - finalGame.cpuScore);
  if (finalMargin <= CLOSE_GAME_MARGIN) {
    sentences.push(`A tight Game ${finalGame.game} (${scoreline(finalGame)}) sealed it for ${squadLabel(winner)}.`);
  } else if (finalMargin >= BLOWOUT_MARGIN) {
    sentences.push(
      `${capitalize(squadLabel(winner))} closed it out in blowout fashion, winning Game ${finalGame.game} ${scoreline(
        finalGame
      )}.`
    );
  } else {
    sentences.push(`${capitalize(squadLabel(winner))} wrapped up the series with a ${scoreline(finalGame)} win in Game ${finalGame.game}.`);
  }

  // 6. Closing: the losing side's best player, and the final tally.
  if (loserStar) {
    sentences.push(
      `${loserStar.name} (${loserStar.positions.join("/")}) kept ${squadLabel(loser)} competitive, but it wasn't enough as ${squadLabel(
        winner
      )} closed out the series ${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}.`
    );
  }

  return sentences
    .slice(0, 6)
    .map(capitalize)
    .join(" ");
}
