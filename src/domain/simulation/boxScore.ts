/**
 * Box scores for a simulated series.
 *
 * The series decides every final score; a box score never re-plays a game.
 * It splits each team's real final score among its players (and into
 * quarters), so the math always checks out:
 *   - player points sum exactly to the team's score
 *   - quarter scores sum exactly to the final
 *   - player rebounds/assists sum exactly to the team totals shown
 *
 * Who gets what follows the roster: better (effective) ratings take a bigger
 * share, out-of-position players produce less, guards collect assists and
 * bigs rebounds, and in Full GM minutes follow the slot weights (Star and
 * Co-Stars play the most). Each game gets its own night-to-night swing.
 *
 * Nothing is stored. Every number comes from a hash of the game (players,
 * score, game number), so a saved game shows the same box score every time
 * it's opened, old saved games included, and it never touches the game's
 * seeded random streams.
 */
import type { RosterEntry } from "@/domain/types";

export interface BoxLine {
  name: string;
  /** Slot label, e.g. "PG", "6th". */
  slot: string;
  pts: number;
  reb: number;
  ast: number;
}

export interface TeamBox {
  lines: BoxLine[];
  /** Q1–Q4; null when the mode has no quarters (Blacktop). */
  quarters: number[] | null;
  pts: number;
  reb: number;
  ast: number;
}

export interface GameBox {
  game: number;
  user: TeamBox;
  cpu: TeamBox;
}

/** What a box score needs to know about one team. */
export interface BoxTeam {
  roster: (RosterEntry | null)[];
  /** Label for each slot, in roster order. */
  slotLabels: readonly string[];
  /** Rating lost to playing this slot (out of position). */
  penalty?: (positions: string[], slot: number) => number;
  /** Share of playing time per slot (Full GM bench, Star ×2…). Default 1. */
  weights?: number[];
}

export interface BoxOptions {
  /** Split each final into four quarters (not for first-to-21 Blacktop). */
  quarters?: boolean;
  /** Typical team rebounds/assists for this mode's scoring level. */
  scale?: "full" | "blacktop";
}

// ── Deterministic randomness, local to box scores ───────────────────
function hash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function rng(key: string): () => number {
  let a = hash(key);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Splits `total` into whole numbers proportional to `weights` that add up to
 * exactly `total` (largest-remainder rounding).
 */
export function apportion(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (total <= 0 || sum <= 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; left > 0; k = (k + 1) % order.length, left--) out[order[k].i]++;
  return out;
}

// How much each position leans toward boards and dimes.
const REB_LEAN: Record<string, number> = { PG: 0.55, SG: 0.7, SF: 1, PF: 1.45, C: 1.8 };
const AST_LEAN: Record<string, number> = { PG: 2.1, SG: 1.25, SF: 1, PF: 0.7, C: 0.55 };

function teamBox(team: BoxTeam, score: number, key: string, opts: BoxOptions): TeamBox {
  const r = rng(key);
  const players = team.roster
    .map((e, slot) => (e ? { e, slot } : null))
    .filter((x): x is { e: RosterEntry; slot: number } => x !== null);

  if (players.length === 0) return { lines: [], quarters: null, pts: score, reb: 0, ast: 0 };

  const eff = players.map(
    ({ e, slot }) => e.player.rating - (team.penalty ? team.penalty(e.player.positions, slot) : 0),
  );
  const mean = eff.reduce((a, b) => a + b, 0) / eff.length;
  const minutes = players.map(({ slot }) => Math.max(0.08, team.weights?.[slot] ?? 1));
  const pos = players.map(({ e }) => e.player.positions[0] ?? "SF");

  // Scoring: playing time × talent, with a night-to-night swing (0.75–1.25×).
  const ptsW = players.map((_, i) => minutes[i] * Math.exp((eff[i] - mean) / 16) * (0.75 + 0.5 * r()));
  const pts = apportion(score, ptsW);

  const blacktop = opts.scale === "blacktop";
  const teamReb = blacktop ? 7 + Math.floor(r() * 7) : 38 + Math.floor(r() * 15);
  const teamAst = blacktop ? 3 + Math.floor(r() * 5) : 19 + Math.floor(r() * 11);
  const reb = apportion(
    teamReb,
    players.map((_, i) => minutes[i] * (REB_LEAN[pos[i]] ?? 1) * (0.5 + r())),
  );
  const ast = apportion(
    teamAst,
    players.map((_, i) => minutes[i] * (AST_LEAN[pos[i]] ?? 1) * (0.5 + r())),
  );

  const quarters =
    opts.quarters === false
      ? null
      : apportion(
          score,
          [0, 1, 2, 3].map(() => 0.8 + 0.4 * r()),
        );

  return {
    lines: players.map(({ e, slot }, i) => ({
      name: e.player.name,
      slot: team.slotLabels[slot] ?? "",
      pts: pts[i],
      reb: reb[i],
      ast: ast[i],
    })),
    quarters,
    pts: score,
    reb: teamReb,
    ast: teamAst,
  };
}

const rosterKey = (roster: (RosterEntry | null)[]) => roster.map((e) => e?.player.id ?? "-").join(",");

/** Box scores for every game of a series, from the final scores it produced. */
export function seriesBoxScores(
  games: { game: number; userScore: number; cpuScore: number }[],
  user: BoxTeam,
  cpu: BoxTeam,
  opts: BoxOptions = {},
): GameBox[] {
  const u = rosterKey(user.roster);
  const c = rosterKey(cpu.roster);
  return games.map((g) => ({
    game: g.game,
    user: teamBox(user, g.userScore, `box|${g.game}|u|${u}|${c}|${g.userScore}-${g.cpuScore}`, opts),
    cpu: teamBox(cpu, g.cpuScore, `box|${g.game}|c|${u}|${c}|${g.userScore}-${g.cpuScore}`, opts),
  }));
}

/** The game's top scorer on one side, for a one-line "who carried it". */
export function topScorer(team: TeamBox): BoxLine | null {
  return team.lines.reduce<BoxLine | null>((best, l) => (!best || l.pts > best.pts ? l : best), null);
}
