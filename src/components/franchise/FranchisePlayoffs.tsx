import BracketView, { type BracketSide } from "@/components/results/BracketView";
import type { BracketSeries, MonthResult } from "@/domain/modes/franchise";

/** Wins for each side of a series, `a`'s first. */
export function seriesWins(s: BracketSeries): [number, number] {
  if (s.games?.length) {
    const a = s.games.filter((g) => g.a > g.b).length;
    return [a, s.games.length - a];
  }
  const [hi, lo] = s.result.split("-").map(Number);
  return s.winner === s.a ? [hi, lo] : [lo, hi];
}

/**
 * A finished month's playoffs as a bracket (the same one Playoff Run draws):
 * every series is a button; the one picked is outlined.
 */
export default function FranchisePlayoffs({
  result,
  meId,
  selected,
  onSelect,
}: {
  result: MonthResult;
  meId: string | null;
  selected: BracketSeries | null;
  onSelect: (s: BracketSeries) => void;
}) {
  const team = (id: string) => result.standings.find((t) => t.userId === id);
  const total = Math.max(0, ...result.bracket.map((s) => s.round));
  const byRound = Array.from({ length: total }, (_, r) => result.bracket.filter((s) => s.round === r + 1));
  const side = (id: string, wins: number, other: string, winner: string): BracketSide => {
    const t = team(id);
    return {
      seed: t?.rank ?? 0,
      name: t?.name ?? "GM",
      wins,
      won: id === winner,
      me: id === meId,
      rating: t?.score,
      favorite: (t?.score ?? 0) >= (team(other)?.score ?? 0),
    };
  };
  const rounds = byRound.map((round) =>
    round.map((s) => {
      const [aw, bw] = seriesWins(s);
      return {
        a: side(s.a, aw, s.b, s.winner),
        b: side(s.b, bw, s.a, s.winner),
      };
    }),
  );
  const at = selected
    ? { round: selected.round - 1, index: byRound[selected.round - 1]?.indexOf(selected) ?? -1 }
    : null;
  return <BracketView rounds={rounds} selected={at} onSelect={(r, i) => onSelect(byRound[r][i])} />;
}
