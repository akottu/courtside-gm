import { positionDistance, positionPenalty } from "./positionPenalty";
import { teamStrength } from "./simulation";
import type { GameResult, SeriesResult } from "./simulation";
import * as T from "./recapTemplates";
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

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven"];

/**
 * A small PRNG seeded from the series itself, so the same series always reads
 * the same way (and it never touches the game's own random streams).
 */
function recapRandom(series: SeriesResult, userRoster: Roster, cpuRoster: Roster): () => number {
  const key = [
    series.games.map((g) => `${g.userScore}-${g.cpuScore}`).join(","),
    userRoster.map((e) => e?.player.id ?? 0).join("."),
    cpuRoster.map((e) => e?.player.id ?? 0).join("."),
  ].join("|");
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m));
}

const label = (p: Player) => `${p.name} (${p.positions.join("/")})`;

// A winner's player is a "bargain" if he's a real star who went for almost nothing.
const BARGAIN_MIN_RATING = 85;
const BARGAIN_MAX_PAID = 3;

export function generateSeriesNarrative(series: SeriesResult, userRoster: Roster, cpuRoster: Roster): string {
  const rand = recapRandom(series, userRoster, cpuRoster);
  const pick = (bank: string[]) => bank[Math.floor(rand() * bank.length)];

  const winner = series.winner;
  const loser: Side = winner === "user" ? "cpu" : "user";
  const winnerRoster = winner === "user" ? userRoster : cpuRoster;
  const loserRoster = winner === "user" ? cpuRoster : userRoster;

  const winnerStars = topPlayers(winnerRoster, 2);
  const loserStar = topPlayers(loserRoster, 1)[0];
  const isSweep = Math.min(series.userWins, series.cpuWins) === 0;
  const finalGame = series.games[series.games.length - 1];

  const vars: Record<string, string> = {
    W: squadLabel(winner),
    L: squadLabel(loser),
    Wp: squadLabel(winner, true),
    Lp: squadLabel(loser, true),
    tally: `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`,
    games: NUMBER_WORDS[series.games.length] ?? String(series.games.length),
  };
  if (winnerStars[0]) Object.assign(vars, { s1: label(winnerStars[0]), n1: winnerStars[0].name });
  if (winnerStars[1]) Object.assign(vars, { s2: label(winnerStars[1]), n2: winnerStars[1].name, unit: unitLabel(winnerStars) });
  if (loserStar) Object.assign(vars, { star: label(loserStar), starN: loserStar.name });
  const say = (bank: string[], extra: Record<string, string> = {}) => fill(pick(bank), { ...vars, ...extra });

  const sentences: string[] = [];

  // 1. Opening: who carried the winner, by name and position.
  if (winnerStars.length >= 2) sentences.push(say(isSweep && rand() < 0.6 ? T.OPEN_DUO_SWEEP : T.OPEN_DUO));
  else if (winnerStars[0]) sentences.push(say(T.OPEN_SOLO));

  // 2. The main game-flow explanation for the outcome.
  const strengthGap = teamStrength(winnerRoster) - teamStrength(loserRoster);
  const g1 = series.games[0];
  const g2 = series.games[1];
  const earlyLeader: Side | null = g1 && g2 && g1.userWin === g2.userWin ? (g1.userWin ? "user" : "cpu") : null;
  if (isSweep) sentences.push(say(T.FLOW_SWEEP));
  else if (wasComeback(series.games, winner)) sentences.push(say(T.FLOW_COMEBACK));
  else if (series.games.length === 7) sentences.push(say(T.FLOW_SEVEN));
  else if (earlyLeader === winner) sentences.push(say(T.FLOW_WIRE));
  else if (strengthGap >= 8) sentences.push(say(T.FLOW_TALENT));
  else if (strengthGap <= 3) sentences.push(say(T.FLOW_EVEN));
  else sentences.push(say(T.FLOW_TRADED));

  // 3. Positional mismatch callout: a concrete cause worth naming on its own.
  const m = findMismatches(loserRoster)[0];
  if (m) sentences.push(say(T.MISMATCH, { mp: m.player.name, mpos: m.player.positions.join("/"), slot: ROSTER_POSITIONS[m.idx] }));

  // 4. A notable blowout earlier in the series, if there was one.
  const earlierBlowout = series.games
    .slice(0, -1)
    .filter((g) => Math.abs(g.userScore - g.cpuScore) >= BLOWOUT_MARGIN)
    .sort((a, b) => Math.abs(b.userScore - b.cpuScore) - Math.abs(a.userScore - a.cpuScore))[0];
  if (earlierBlowout) {
    sentences.push(
      say(T.BLOWOUT, { B: squadLabel(earlierBlowout.userWin ? "user" : "cpu"), g: String(earlierBlowout.game), score: scoreline(earlierBlowout) })
    );
  }

  // 5. How it actually ended.
  const finalMargin = Math.abs(finalGame.userScore - finalGame.cpuScore);
  const finalVars = { g: String(finalGame.game), score: scoreline(finalGame) };
  if (finalMargin <= CLOSE_GAME_MARGIN) sentences.push(say(T.FINAL_CLOSE, finalVars));
  else if (finalMargin >= BLOWOUT_MARGIN) sentences.push(say(T.FINAL_BLOWOUT, finalVars));
  else sentences.push(say(T.FINAL_NORMAL, finalVars));

  // 6. The steal of the draft, if the winner had one.
  const bargain = winnerRoster
    .filter((e): e is NonNullable<typeof e> => e !== null)
    .filter((e) => e.player.rating >= BARGAIN_MIN_RATING && e.paid <= BARGAIN_MAX_PAID && !e.auto)
    // Skip the top star the opener already named.
    .filter((e) => e.player.id !== winnerStars[0]?.id)
    .sort((a, b) => b.player.rating - a.player.rating)[0];
  if (bargain && sentences.length < 6) sentences.push(say(T.BARGAIN, { bp: label(bargain.player), bpaid: String(bargain.paid) }));

  // 7. Closing: the losing side's best player, and the final tally.
  if (loserStar) sentences.push(say(isSweep && rand() < 0.5 ? T.CLOSING_SWEEP : T.CLOSING));

  // Capitalize sentence starts, including ones inside a line ("... {W} wins").
  return sentences
    .map(capitalize)
    .join(" ")
    .replace(/([.!?]\s+)([a-z])/g, (_, gap: string, c: string) => gap + c.toUpperCase());
}
