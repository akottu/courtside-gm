import { topScorer } from "@/domain/simulation/boxScore";
import { getDraftRules, type DraftRules } from "@/domain/draft/draftRules";
import { draftBoxScores } from "@/domain/simulation/draftBoxScores";
import { teamStrength } from "@/domain/simulation/simulation";
import type { GameResult, SeriesResult } from "@/domain/simulation/simulation";
import * as T from "./recapTemplates";
import type { Player, Roster, Side } from "@/domain/types";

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
function findMismatches(roster: Roster, rules: DraftRules): Mismatch[] {
  const out: Mismatch[] = [];
  roster.forEach((entry, idx) => {
    if (!entry) return;
    const penalty = rules.penalty(entry.player.positions, idx);
    if (penalty >= SIGNIFICANT_PENALTY_THRESHOLD) out.push({ idx, player: entry.player, penalty });
  });
  return out.sort((a, b) => b.penalty - a.penalty);
}

/** The mode's roster rules, from the roster's size (5 standard, 3 Blacktop, 13 Full GM). */
function rulesFor(roster: Roster): DraftRules {
  return getDraftRules(roster.length === 3 ? "blacktop" : roster.length === 13 ? "full-gm" : "standard");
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
  return `${seriesHeadline(series, userRoster, cpuRoster)}\n${seriesBody(series, userRoster, cpuRoster)}`;
}

/** "Rose wins Game 7": a few words over the recap, naming the winner's star. Never says who "you" are, so it reads for both GMs. */
function seriesHeadline(series: SeriesResult, userRoster: Roster, cpuRoster: Roster): string {
  const rand = recapRandom(series, cpuRoster, userRoster); // its own draw, so the body's wording doesn't shift
  const pick = (bank: string[]) => bank[Math.floor(rand() * bank.length)];
  const winner: Side = series.winner;
  const winnerRoster = winner === "user" ? userRoster : cpuRoster;
  const loserRoster = winner === "user" ? cpuRoster : userRoster;
  const single = series.games.length === 1;
  let starName = topPlayers(winnerRoster, 1)[0]?.name ?? "";
  const game = series.games[0];
  if (single) {
    const box = draftBoxScores({ userRoster, cpuRoster, rules: "blacktop" }, [game])[0];
    starName = topScorer(winner === "user" ? box.user : box.cpu)?.name ?? starName;
  }
  const vars = {
    Star: surname(starName),
    games: capitalize(NUMBER_WORDS[series.games.length] ?? String(series.games.length)),
    score: single ? `${Math.max(game.userScore, game.cpuScore)}-${Math.min(game.userScore, game.cpuScore)}` : "",
  };
  let bank: string[];
  if (single) {
    const margin = Math.abs(game.userScore - game.cpuScore);
    bank = margin <= 2 ? HEAD_GAME_CLOSE : margin >= 8 ? HEAD_GAME_BLOWOUT : HEAD_GAME;
  } else {
    const gap = teamStrength(winnerRoster) - teamStrength(loserRoster);
    if (Math.min(series.userWins, series.cpuWins) === 0) bank = HEAD_SWEEP;
    else if (gap < 0) bank = HEAD_UPSET;
    else if (wasComeback(series.games, winner)) bank = HEAD_COMEBACK;
    else if (series.games.length === 7) bank = HEAD_SEVEN;
    else if (gap >= 8) bank = HEAD_DOMINANT;
    else bank = HEAD_SERIES;
  }
  return fill(pick(bank), vars);
}

/** "Jaylen Brown" → "Brown"; keeps suffixes ("Porter Jr."). */
function surname(name: string): string {
  const parts = name.split(" ");
  if (parts.length > 2 && /^(Jr\.?|Sr\.?|II|III|IV)$/.test(parts[parts.length - 1])) return parts.slice(-2).join(" ");
  return parts.length > 1 ? parts.slice(1).join(" ") : name;
}

const HEAD_SWEEP = ["{Star} leads the sweep", "Four and done", "A clean sweep", "{Star} sweeps it", "Brooms out"];
const HEAD_SEVEN = ["Survived in seven", "{Star} wins Game 7", "Seven games deep", "{Star} closes it in seven"];
const HEAD_UPSET = ["Upset in {games}", "{Star} spoils the script", "The underdog bites", "Paper lies"];
const HEAD_COMEBACK = ["{Star} leads the comeback", "Back from the brink", "Down, not out"];
const HEAD_DOMINANT = ["Never in doubt", "{Star} and company roll", "No contest"];
const HEAD_SERIES = [
  "{Star} delivers",
  "{Star} carries the load",
  "{Star} takes over",
  "Done in {games}",
  "{Star} answers the bell",
];
const HEAD_GAME_CLOSE = ["Survived by a bucket", "{Star} edges it {score}", "Down to the last bucket"];
const HEAD_GAME_BLOWOUT = ["No contest", "{Star} runs the park", "{Star} rolls {score}"];
const HEAD_GAME = ["{Star} owns the blacktop", "{Star} takes it {score}", "{Star} gets to 21 first"];

function seriesBody(series: SeriesResult, userRoster: Roster, cpuRoster: Roster): string {
  const rules = rulesFor(userRoster);
  if (rules.id === "blacktop" && series.games.length === 1) return generateGameNarrative(series, userRoster, cpuRoster);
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
  if (winnerStars[1])
    Object.assign(vars, { s2: label(winnerStars[1]), n2: winnerStars[1].name, unit: unitLabel(winnerStars) });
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
  const m = findMismatches(loserRoster, rules)[0];
  if (m)
    sentences.push(
      say(T.MISMATCH, { mp: m.player.name, mpos: m.player.positions.join("/"), slot: rules.slotLabels[m.idx] }),
    );

  // 4. A notable blowout earlier in the series, if there was one.
  const earlierBlowout = series.games
    .slice(0, -1)
    .filter((g) => Math.abs(g.userScore - g.cpuScore) >= BLOWOUT_MARGIN)
    .sort((a, b) => Math.abs(b.userScore - b.cpuScore) - Math.abs(a.userScore - a.cpuScore))[0];
  if (earlierBlowout) {
    sentences.push(
      say(T.BLOWOUT, {
        B: squadLabel(earlierBlowout.userWin ? "user" : "cpu"),
        g: String(earlierBlowout.game),
        score: scoreline(earlierBlowout),
      }),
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
    // (Free transfers and Snake Draft's picks weren't bought, so they're no bargain.)
    .filter((e) => e.player.rating >= BARGAIN_MIN_RATING && e.paid <= BARGAIN_MAX_PAID && !e.auto && !e.picked)
    // Skip the top star the opener already named.
    .filter((e) => e.player.id !== winnerStars[0]?.id)
    .sort((a, b) => b.player.rating - a.player.rating)[0];
  if (bargain && sentences.length < 6)
    sentences.push(say(T.BARGAIN, { bp: label(bargain.player), bpaid: String(bargain.paid) }));

  // 7. Closing: the losing side's best player, and the final tally.
  if (loserStar) sentences.push(say(isSweep && rand() < 0.5 ? T.CLOSING_SWEEP : T.CLOSING));

  return finish(sentences);
}

/** Capitalize sentence starts, including ones inside a line ("... {W} wins"). */
function finish(sentences: string[]): string {
  return sentences
    .map(capitalize)
    .join(" ")
    .replace(/([.!?]\s+)([a-z])/g, (_, gap: string, c: string) => gap + c.toUpperCase());
}

// ── One game to 21 (Blacktop) ───────────────────────────────────────

const BLACKTOP_SLOT_NAMES: Record<string, string> = { G: "guard", W: "wing", B: "big" };

const GAME_LEAD = [
  "{top} ({tpos}) carried {W} with {pts} points.",
  "{top} ({tpos}) was the difference, scoring {pts} for {W}.",
  "{W} leaned on {top} ({tpos}), and he answered with {pts} points.",
  "{top} ({tpos}) put up {pts} to lead {W}.",
  "{pts} points from {top} ({tpos}) set the pace for {W}.",
];
const GAME_CLOSE = [
  "It came down to the last bucket, {W} winning {score}.",
  "{W} survived a one-possession finish, {score}.",
  "Neither side could pull away until {W} closed it out, {score}.",
  "{L} was a bucket away, but {W} got to 21 first, {score}.",
];
const GAME_BLOWOUT = [
  "It was over early: {W} cruised, {score}.",
  "{W} was never in danger, winning {score}.",
  "{L} never got going and fell {score}.",
  "{W} ran {L} off the court, {score}.",
];
const GAME_NORMAL = [
  "{W} built a cushion and held it, winning {score}.",
  "{W} pulled away late to take it {score}.",
  "{W} took control midway through and won {score}.",
  "{W} kept {L} at arm's length, {score}.",
];
const GAME_UPSET = [
  "{W} did it with the lesser roster on paper.",
  "On paper {L} had the better three; on the court it didn't matter.",
];
const GAME_TALENT = ["{Wp} three was simply better, man for man.", "{W} won the draft, then won the game."];
const GAME_MISMATCH = [
  "{mp} ({mpos}) was out of place at {slot}, and {Lp} lineup paid for it.",
  "Playing {mp} ({mpos}) at {slot} cost {L} more than it could afford.",
];
const GAME_LOSER = [
  "{lp} ({lpos}) scored {lpts} for {L}, but it wasn't enough.",
  "{lp} ({lpos}) kept {L} in it with {lpts}.",
  "{lp} ({lpos}) had {lpts} for {L} in a losing effort.",
];

/** A recap of a single Blacktop game to 21, from its box score. */
export function generateGameNarrative(series: SeriesResult, userRoster: Roster, cpuRoster: Roster): string {
  const rules = getDraftRules("blacktop");
  const rand = recapRandom(series, userRoster, cpuRoster);
  const pick = (bank: string[]) => bank[Math.floor(rand() * bank.length)];
  const game = series.games[0];
  const winner: Side = game.userWin ? "user" : "cpu";
  const loser: Side = winner === "user" ? "cpu" : "user";
  const winnerRoster = winner === "user" ? userRoster : cpuRoster;
  const loserRoster = winner === "user" ? cpuRoster : userRoster;
  const box = draftBoxScores({ userRoster, cpuRoster, rules: "blacktop" }, [game])[0];
  const winBox = winner === "user" ? box.user : box.cpu;
  const loseBox = winner === "user" ? box.cpu : box.user;

  const vars: Record<string, string> = {
    W: squadLabel(winner),
    L: squadLabel(loser),
    Wp: squadLabel(winner, true),
    Lp: squadLabel(loser, true),
    score: scoreline(game),
  };
  const say = (bank: string[], extra: Record<string, string> = {}) => fill(pick(bank), { ...vars, ...extra });
  const positionsOf = (roster: Roster, name: string) =>
    roster.find((e) => e?.player.name === name)?.player.positions.join("/") ?? "";
  const sentences: string[] = [];

  const top = topScorer(winBox);
  if (top)
    sentences.push(say(GAME_LEAD, { top: top.name, tpos: positionsOf(winnerRoster, top.name), pts: String(top.pts) }));

  const margin = Math.abs(game.userScore - game.cpuScore);
  sentences.push(say(margin <= 2 ? GAME_CLOSE : margin >= 8 ? GAME_BLOWOUT : GAME_NORMAL));

  const avg = (r: Roster) => {
    const ps = r.filter(Boolean).map((e) => e!.player.rating);
    return ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : 0;
  };
  const gap = avg(winnerRoster) - avg(loserRoster);
  if (gap <= -3) sentences.push(say(GAME_UPSET));
  else if (gap >= 6) sentences.push(say(GAME_TALENT));

  const m = findMismatches(loserRoster, rules)[0];
  if (m) {
    const label = rules.slotLabels[m.idx];
    sentences.push(
      say(GAME_MISMATCH, {
        mp: m.player.name,
        mpos: m.player.positions.join("/"),
        slot: BLACKTOP_SLOT_NAMES[label] ?? label,
      }),
    );
  }

  const theirs = topScorer(loseBox);
  if (theirs && theirs.pts > 0)
    sentences.push(
      say(GAME_LOSER, { lp: theirs.name, lpos: positionsOf(loserRoster, theirs.name), lpts: String(theirs.pts) }),
    );

  return finish(sentences);
}
