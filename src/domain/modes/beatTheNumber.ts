/**
 * Power Golf: a solo golf puzzle. Fifteen players at set prices, and a
 * target team of five others. Pick five whose power (chemistry in) is
 * higher than the target's, spending as little as you can: your score is what
 * you spent, lowest wins. A team that isn't better loses, and there's no score.
 * The best-of-7 is still played out for the box score, but the better team
 * always takes it, as in The Cut: no dice decide the puzzle.
 *
 * The best score is the cheapest five that outscore the target; par sits a
 * quarter above it, so a good pick makes par and a sharper one a birdie.
 *
 * Days before BTN_RULES_FROM kept the old rules (the series on the puzzle's
 * dice decided it, and par was the best score), since their boards were
 * scored that way.
 *
 * A day's puzzle (`d~2026-12-03`) is the same for everyone; practice puzzles
 * (`x~<letters/digits>`) are fresh ones.
 */
import { getPool } from "@/domain/players/pools";
import { STABLE_POOLS } from "@/domain/players/stablePools";
import { random, withSeed } from "@/domain/rng";
import { simulateSeries, type SeriesResult } from "@/domain/simulation/simulation";
import type { Player, Roster } from "@/domain/types";
import { lineup } from "./packageDeal";
import { playerDirectory } from "@/domain/players/directory";
import { dailyPuzzleId, isPuzzleId, practicePuzzleId } from "./puzzleIds";
import { costOf, perfectRoster, perfectScore, pricePool, type PricedPlayer } from "./perfectTeam";

export const BTN_ROSTER = 5;
/** Players on the market. */
export const BTN_MARKET = 15;
/** The best score (the cheapest winning team) is kept in this range, so a puzzle is neither free nor out of reach. */
export const BTN_PAR_MIN = 12;
export const BTN_PAR_MAX = 30;
/** Par is the best score plus this share of it (rounded): reachable for a good pick, beatable for a great one. */
export const BTN_PAR_MARGIN = 0.25;
/**
 * The first day's puzzle on today's rules (the better team wins; par above the
 * best score), and every practice one. Earlier days keep the old rules.
 */
export const BTN_RULES_FROM = "2026-12-08";

/** Whether a puzzle id is a day from before BTN_RULES_FROM (dice decided it; par was the best score). */
function oldRules(id: string): boolean {
  return id.startsWith("d~") && id.slice(2) < BTN_RULES_FROM;
}

/** Whether the better power decides this puzzle (false only for days before BTN_RULES_FROM). */
export const scoreDecides = (id: string) => !oldRules(id);

/** Par for a puzzle whose cheapest winning team costs `best`. */
export function parFor(best: number, id: string): number {
  return oldRules(id) ? best : best + Math.round(BTN_PAR_MARGIN * best);
}

/** How many dice rolls the box score may take to land on the decided winner (a near-even pair needs one or two). */
const SERIES_ROLLS = 64;
/** Players on the market and the target are in at least this many pools: known names. */
export const BTN_MIN_POOLS = 4;

export interface BeatPuzzle {
  id: string;
  daily: boolean;
  pool: string;
  /** The players you can buy, dearest first. */
  market: PricedPlayer[];
  /** The team to beat, seated. */
  target: Roster;
  /** Its power (chemistry in). */
  targetScore: number;
  /** What a good score is: the best score plus BTN_PAR_MARGIN of it. */
  par: number;
  /** The cheapest winning team's cost (the best score), and one such team. */
  best: number;
  bestPicks: PricedPlayer[];
}

/** A day's puzzle, a practice one, and whether an id is one (src/domain/modes/puzzleIds). */
export const dailyBeatId = dailyPuzzleId;
export const practiceBeatId = practicePuzzleId;
export const isBeatId = isPuzzleId;

type PuzzleCore = Pick<BeatPuzzle, "id" | "pool" | "target" | "targetScore">;

/** Whether these picks beat the target: a higher power (on old-rules days, the series on the puzzle's dice). */
function beatWins(puzzle: PuzzleCore, picks: PricedPlayer[]): boolean {
  if (oldRules(puzzle.id)) return diceSeries(puzzle, picks).winner === "user";
  return perfectScore(picks, puzzle.pool) > puzzle.targetScore;
}

/** The series on the puzzle's own dice, whoever is playing (what decided old-rules days). */
function diceSeries(puzzle: PuzzleCore, picks: PricedPlayer[], roll = 0): SeriesResult {
  return withSeed(`beat-the-number-${puzzle.id}:series${roll ? `:${roll}` : ""}`, () =>
    simulateSeries(perfectRoster(picks), puzzle.target, puzzle.pool),
  );
}

/**
 * The best-of-7 these picks play against the target, for the box score. On
 * today's rules it's the first of the puzzle's seeded rolls that the better
 * team wins, so the series always agrees with the result; the same picks get
 * the same series every time.
 */
export function beatSeries(puzzle: PuzzleCore, picks: PricedPlayer[]): SeriesResult {
  const first = diceSeries(puzzle, picks);
  if (oldRules(puzzle.id)) return first;
  const want = beatWins(puzzle, picks) ? "user" : "cpu";
  for (let roll = 0; roll < SERIES_ROLLS; roll++) {
    const s = roll === 0 ? first : diceSeries(puzzle, picks, roll);
    if (s.winner === want) return s;
  }
  // Practically unreachable (it needs 64 upsets in a row); the result still stands on the scores.
  return first;
}

/**
 * The cheapest five that win: every five, cheapest first, the first winner
 * kept. Teams are tried by cost, then by power (stronger first), so the
 * team kept is the strongest at that price. A rare team the skip passes over
 * can come in a stroke or two under it.
 */
function findBest(market: PricedPlayer[], puzzle: PuzzleCore): { cost: number; picks: PricedPlayer[] } | null {
  const fives: { picks: PricedPlayer[]; cost: number; score: number }[] = [];
  const pick: PricedPlayer[] = [];
  const walk = (start: number) => {
    if (pick.length === BTN_ROSTER) {
      fives.push({ picks: [...pick], cost: costOf(pick), score: perfectScore(pick, puzzle.pool) });
      return;
    }
    for (let i = start; i < market.length; i++) {
      pick.push(market[i]);
      walk(i + 1);
      pick.pop();
    }
  };
  walk(0);
  fives.sort((a, b) => a.cost - b.cost || b.score - a.score);
  if (!oldRules(puzzle.id)) {
    const f = fives.find((x) => x.score > puzzle.targetScore);
    return f ? { cost: f.cost, picks: f.picks } : null;
  }
  // On the same dice a team no stronger than one that lost loses too, so it isn't played.
  let lost = -Infinity;
  for (const f of fives) {
    if (f.score <= lost) continue;
    if (diceSeries(puzzle, f.picks).winner === "user") return { cost: f.cost, picks: f.picks };
    lost = f.score;
  }
  return null;
}

/** A puzzle from its id: the pool, the market, the target, the best score and par (tried until the best score lands in range). */
export function makeBeatPuzzle(id: string): BeatPuzzle {
  const daily = id.startsWith("d~");
  const fame = new Map(playerDirectory().map((p) => [p.id, p.pools]));
  for (let attempt = 0; attempt < 50; attempt++) {
    const drawn = withSeed(`beat-the-number-${id}:${attempt}`, () => {
      const pool = STABLE_POOLS[Math.floor(random("btn-pool") * STABLE_POOLS.length)];
      // Known names: players in a few pools, when the pool has enough of them.
      const all = getPool(pool);
      const known = all.filter((p) => (fame.get(p.id) ?? 0) >= BTN_MIN_POOLS);
      const players: Player[] = [...(known.length >= BTN_MARKET + BTN_ROSTER ? known : all)];
      for (let i = players.length - 1; i > 0; i--) {
        const j = Math.floor(random("btn-shuffle") * (i + 1));
        [players[i], players[j]] = [players[j], players[i]];
      }
      return { pool, players };
    });
    const { pool, players } = drawn;
    const market = pricePool(players.slice(0, BTN_MARKET));
    const target = lineup(
      players.slice(BTN_MARKET, BTN_MARKET + BTN_ROSTER).map((player) => ({ player, paid: 0, userBid: 0, cpuBid: 0 })),
    );
    const targetScore = perfectScore(
      target.flatMap((e) => (e ? [{ player: e.player, price: 0 }] : [])),
      pool,
    );
    const found = findBest(market, { id, pool, target, targetScore });
    if (!found || found.cost < BTN_PAR_MIN || found.cost > BTN_PAR_MAX) continue;
    return {
      id,
      daily,
      pool,
      market,
      target,
      targetScore,
      par: parFor(found.cost, id),
      best: found.cost,
      bestPicks: found.picks,
    };
  }
  throw new Error(`No Power Golf puzzle fits for ${id}`);
}

export interface BeatResult {
  won: boolean;
  cost: number;
  /** Strokes over (+) or under (−) par; null when the team wasn't better (lost). */
  toPar: number | null;
  series: SeriesResult;
}

/** Plays five picks (ids from the market) against the target: won if their power is higher. Null if they aren't five different market players. */
export function playBeat(puzzle: BeatPuzzle, ids: number[]): BeatResult | null {
  if (ids.length !== BTN_ROSTER || new Set(ids).size !== BTN_ROSTER) return null;
  const picks = ids.map((id) => puzzle.market.find((p) => p.player.id === id));
  if (picks.some((p) => !p)) return null;
  const chosen = picks as PricedPlayer[];
  const won = beatWins(puzzle, chosen);
  const series = beatSeries(puzzle, chosen);
  const cost = costOf(chosen);
  return { won, cost, toPar: won ? cost - puzzle.par : null, series };
}

/** "Par" (spent exactly par), "+3" (over), "−2" (under), golf style. Not golf's "E": it read as a grade. */
export const toParText = (n: number) => (n === 0 ? "Par" : n > 0 ? `+${n}` : `−${-n}`);

/** A share line: the day, the score against par, and the series. */
export function beatShare(puzzle: BeatPuzzle, result: BeatResult): string {
  const head = `Courtside GM · Power Golf${puzzle.daily ? ` · ${puzzle.id.slice(2)}` : ""}`;
  const line = result.won
    ? `⛳ $${result.cost} (${toParText(result.toPar ?? 0)}) · won ${result.series.userWins}-${result.series.cpuWins}`
    : `❌ lost ${result.series.cpuWins}-${result.series.userWins} · par $${puzzle.par}`;
  return `${head}\n${line}`;
}
