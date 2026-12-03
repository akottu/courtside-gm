/**
 * Beat the Number: a solo golf puzzle. Fifteen players at set prices, and a
 * target team of five others. Pick five whose team beats the target in a
 * best-of-7, spending as little as you can: your score is what you spent,
 * lowest wins. Lose the series and there's no score.
 *
 * Every team faces the same dice: a puzzle's series is drawn from its own
 * seed, whoever is playing, so a stronger team never does worse than a weaker
 * one on the same night. Par is the cheapest winning team there is.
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
import { playerDirectory } from "./startingGrid";
import { costOf, perfectRoster, perfectScore, pricePool, type PricedPlayer } from "./perfectTeam";

export const BTN_ROSTER = 5;
/** Players on the market. */
export const BTN_MARKET = 15;
/** Par is kept in this range, so a puzzle is neither free nor out of reach. */
export const BTN_PAR_MIN = 12;
export const BTN_PAR_MAX = 30;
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
  /** Its team score (chemistry in). */
  targetScore: number;
  /** The cheapest winning team's cost, and one such team. */
  par: number;
  parPicks: PricedPlayer[];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PRACTICE = /^[a-z0-9]{6,16}$/;

export const dailyBeatId = (day: string) => `d~${day}`;
/** A fresh practice puzzle's id, from a random number the caller supplies. */
export const practiceBeatId = (r: number) =>
  `x~${Math.floor(r * 36 ** 8)
    .toString(36)
    .padStart(8, "0")}`;

/** Whether an id is a puzzle: today's or an earlier day's (never a future one), or a practice one. */
export function isBeatId(id: string, today: string): boolean {
  const [kind, tail, extra] = id.split("~");
  if (extra !== undefined || !tail) return false;
  if (kind === "d") return DATE.test(tail) && tail <= today;
  return kind === "x" && PRACTICE.test(tail);
}

/** The series these picks play against the target: the puzzle's own dice, whoever is playing. */
export function beatSeries(puzzle: Pick<BeatPuzzle, "id" | "pool" | "target">, picks: PricedPlayer[]): SeriesResult {
  return withSeed(`beat-the-number-${puzzle.id}:series`, () =>
    simulateSeries(perfectRoster(picks), puzzle.target, puzzle.pool),
  );
}

/**
 * The cheapest five that win: every five, cheapest first, the first winner
 * kept. Teams are tried by cost, then by team score (stronger first), so
 * par's team is the best one at that price. A rare team the skip passes over
 * can beat par by a stroke or two; that's an eagle, not an error.
 */
function findPar(
  market: PricedPlayer[],
  puzzle: Pick<BeatPuzzle, "id" | "pool" | "target">,
): { par: number; picks: PricedPlayer[] } | null {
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
  // On the same dice a team no stronger than one that lost loses too, so it isn't played.
  let lost = -Infinity;
  for (const f of fives) {
    if (f.score <= lost) continue;
    if (beatSeries(puzzle, f.picks).winner === "user") return { par: f.cost, picks: f.picks };
    lost = f.score;
  }
  return null;
}

/** A puzzle from its id: the pool, the market, the target and par (tried until par lands in range). */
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
    const base = { id, pool, target };
    const found = findPar(market, base);
    if (!found || found.par < BTN_PAR_MIN || found.par > BTN_PAR_MAX) continue;
    const targetScore = perfectScore(
      target.flatMap((e) => (e ? [{ player: e.player, price: 0 }] : [])),
      pool,
    );
    return { id, daily, pool, market, target, targetScore, par: found.par, parPicks: found.picks };
  }
  throw new Error(`No Beat the Number puzzle fits for ${id}`);
}

export interface BeatResult {
  won: boolean;
  cost: number;
  /** Strokes over (+) or under (−) par; null when the series was lost. */
  toPar: number | null;
  series: SeriesResult;
}

/** Plays five picks (ids from the market) against the target. Null if they aren't five different market players. */
export function playBeat(puzzle: BeatPuzzle, ids: number[]): BeatResult | null {
  if (ids.length !== BTN_ROSTER || new Set(ids).size !== BTN_ROSTER) return null;
  const picks = ids.map((id) => puzzle.market.find((p) => p.player.id === id));
  if (picks.some((p) => !p)) return null;
  const chosen = picks as PricedPlayer[];
  const series = beatSeries(puzzle, chosen);
  const won = series.winner === "user";
  const cost = costOf(chosen);
  return { won, cost, toPar: won ? cost - puzzle.par : null, series };
}

/** "E", "+3", "−2" (golf style). */
export const toParText = (n: number) => (n === 0 ? "E" : n > 0 ? `+${n}` : `−${-n}`);

/** A share line: the day, the score against par, and the series. */
export function beatShare(puzzle: BeatPuzzle, result: BeatResult): string {
  const head = `Courtside GM · Beat the Number${puzzle.daily ? ` · ${puzzle.id.slice(2)}` : ""}`;
  const line = result.won
    ? `⛳ $${result.cost} (${toParText(result.toPar ?? 0)}) · won ${result.series.userWins}-${result.series.cpuWins}`
    : `❌ lost ${result.series.cpuWins}-${result.series.userWins} · par $${puzzle.par}`;
  return `${head}\n${line}`;
}
