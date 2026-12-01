import { playoffRoundName, type BracketSeries, type MonthResult } from "@/domain/modes/franchise";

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
 * A finished month's playoffs: one column per round (stacked on a phone).
 * Every series is a button; the one picked is outlined.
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
  const rounds = Math.max(0, ...result.bracket.map((s) => s.round));
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {Array.from({ length: rounds }, (_, r) => r + 1).map((round) => (
        <div key={round} className="flex flex-col gap-2 sm:justify-around">
          <p className="text-2xs font-bold uppercase tracking-[0.12em] text-neutral-500">
            {playoffRoundName(round, rounds)}
          </p>
          {result.bracket
            .filter((s) => s.round === round)
            .map((s) => {
              const wins = seriesWins(s);
              const on = selected === s;
              return (
                <button
                  key={`${s.a}-${s.b}`}
                  type="button"
                  onClick={() => onSelect(s)}
                  aria-pressed={on}
                  aria-label={`${team(s.a)?.name ?? "GM"} ${wins[0]}, ${team(s.b)?.name ?? "GM"} ${wins[1]}: see the series`}
                  className={`flex flex-col gap-1 rounded-xl border px-3 py-2 text-left transition ${
                    on
                      ? "border-brand-400 bg-brand-selected"
                      : "border-neutral-800 bg-surface-sunken hover:border-neutral-600"
                  }`}
                >
                  {[s.a, s.b].map((id, side) => {
                    const t = team(id);
                    const won = id === s.winner;
                    return (
                      <span key={id} className="flex min-h-6 items-center gap-2 text-sm">
                        <span className="w-4 text-right font-mono text-2xs text-neutral-500">{t?.rank ?? ""}</span>
                        <span
                          className={`min-w-0 flex-1 truncate ${won ? "font-bold" : "text-neutral-400"} ${id === meId ? "text-brand-300" : won ? "text-white" : ""}`}
                        >
                          {t?.name ?? "GM"}
                        </span>
                        <span className={`font-mono ${won ? "font-bold text-white" : "text-neutral-500"}`}>
                          {wins[side]}
                        </span>
                      </span>
                    );
                  })}
                </button>
              );
            })}
        </div>
      ))}
    </div>
  );
}
