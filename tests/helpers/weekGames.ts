/**
 * Builders for the weekly-features tests (tests/unit/progression/weeklyFeatures/): one saved game as the features
 * read it (src/domain/progression/weeklyFeatures WeekGame), and both sides of a head-to-head series.
 */
import type { WeekGame } from "@/domain/progression/weeklyFeatures";

let n = 0;

/** A Standard CPU win on Wednesday of the week of 2026-12-21, with a roster that spent $20 of $25. */
export function weekGame(over: Partial<WeekGame> = {}): WeekGame {
  n++;
  return {
    id: `g${n}`,
    userId: "ann",
    mode: "standard",
    category: "modern-day",
    userWon: true,
    seriesResult: "4-2",
    playedAt: new Date(Date.UTC(2026, 11, 23, 15, 0, n)).toISOString(),
    cpuTier: "pro",
    ratingChange: null,
    h2h: false,
    opponentName: "CPU",
    power: 80,
    oppPower: 78,
    budget: 25,
    spent: 20,
    roster: ["PG", "SG", "SF", "PF", "C"].map((pos, i) => ({
      name: `Player ${n}-${i}`,
      team: `Team ${i}`,
      season: 2020,
      positions: [pos],
      assigned: pos,
    })),
    scores: [],
    topGame: null,
    topShare: null,
    topBid: null,
    ...over,
  };
}

/** `count` games like `over` (each its own id and instant). */
export const weekGames = (count: number, over: Partial<WeekGame> = {}): WeekGame[] =>
  Array.from({ length: count }, () => weekGame(over));

/**
 * Both sides' rows of one head-to-head series, saved at the same instant: `a` beat `b` with these scores (a's
 * first). `a` and `b` are user ids; a side's name comes from the picker's nameOf.
 */
export function series(
  a: string,
  b: string,
  scores: [number, number][],
  opts: {
    powers?: [number, number];
    gain?: number;
    mode?: string;
    topPts?: [number, number];
    topBid?: [number, number];
  } = {},
): WeekGame[] {
  const [pa, pb] = opts.powers ?? [85, 85];
  const wins = scores.filter(([x, y]) => x > y).length;
  const result = `${wins}-${scores.length - wins}`;
  const at = new Date(Date.UTC(2026, 11, 23, 15, 0, ++n)).toISOString();
  const gain = opts.gain ?? 10;
  const side = (who: string, other: string, won: boolean, i: 0 | 1): WeekGame =>
    weekGame({
      id: `${at}-${who}`,
      userId: who,
      h2h: true,
      cpuTier: null,
      mode: opts.mode ?? "standard",
      userWon: won,
      seriesResult: result,
      playedAt: at,
      opponentName: other,
      power: i === 0 ? pa : pb,
      oppPower: i === 0 ? pb : pa,
      ratingChange: won ? gain : -gain,
      scores: scores.map(([x, y]) => (i === 0 ? { user: x, opp: y } : { user: y, opp: x })),
      topGame: opts.topPts ? { name: `${who} star`, pts: opts.topPts[i] } : null,
      topBid: opts.topBid ? { name: `${who} buy`, amount: opts.topBid[i] } : null,
    });
  return [side(a, b, true, 0), side(b, a, false, 1)];
}

export const SWEEP: [number, number][] = [
  [130, 110],
  [128, 108],
  [125, 105],
  [120, 100],
];
export const SEVEN: [number, number][] = [
  [100, 98],
  [97, 99],
  [101, 100],
  [95, 96],
  [102, 101],
  [99, 100],
  [103, 102],
];
