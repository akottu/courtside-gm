import type { BracketSeries, GroupResults, GroupState } from "@/domain/pvp/groupDraft";

interface Props {
  results: GroupResults;
  state: GroupState;
  mySeat: number;
  /** The series on show above; every series is a button that shows it. */
  selected?: BracketSeries | null;
  onSelect?: (s: BracketSeries) => void;
}

/**
 * Sealed List's finish: the round robin's standings, then every series it was
 * decided by, one per row (GM, the score, GM), each a button that shows it.
 */
export default function RoundRobinTable({ results, state, mySeat, selected, onSelect }: Props) {
  const table = results.table ?? [];
  const games = results.games ?? [];
  const name = (seat: number) => (seat === mySeat ? "You" : (state.seats[seat]?.name ?? "GM"));
  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[320px] text-left text-sm">
          <thead className="bg-panel text-2xs uppercase tracking-wider text-ink-faint">
            <tr>
              <th className="px-3 py-2 font-bold">#</th>
              <th className="px-3 py-2 font-bold">GM</th>
              <th className="px-3 py-2 text-right font-bold">Series</th>
              <th className="px-3 py-2 text-right font-bold">+/−</th>
            </tr>
          </thead>
          <tbody>
            {table.map((row) => (
              <tr key={row.seat} className={`border-t border-line/70 ${row.seat === mySeat ? "bg-accent-fill/5" : ""}`}>
                <td className="px-3 py-2 font-num text-xs text-ink-faint">{results.place[row.seat]}</td>
                <td className="px-3 py-2 font-semibold text-ink">{name(row.seat)}</td>
                <td className="px-3 py-2 text-right font-num text-ink-soft">
                  {row.wins}–{row.losses}
                </td>
                <td
                  className={`px-3 py-2 text-right font-num ${row.pointDiff > 0 ? "text-emerald-400" : row.pointDiff < 0 ? "text-red-400" : "text-ink-muted"}`}
                >
                  {row.pointDiff > 0 ? "+" : ""}
                  {row.pointDiff}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="grid gap-1.5 lg:grid-cols-2">
        {games.map((g) => {
          if (g.b === null || !g.series) return null;
          const aWins = g.series.userWins;
          const bWins = g.series.cpuWins;
          const on = selected === g;
          const mine = g.a === mySeat || g.b === mySeat;
          return (
            <li key={`${g.a}-${g.b}`}>
              <button
                type="button"
                onClick={() => onSelect?.(g)}
                aria-pressed={on}
                aria-label={`${name(g.a)} ${aWins}, ${name(g.b)} ${bWins}: see the series`}
                className={`grid w-full grid-cols-[minmax(0,1fr)_5.5rem_minmax(0,1fr)] items-center gap-2 rounded-lg border px-3 py-2.5 text-sm transition hover:border-line-loud ${
                  on
                    ? "border-accent-line-bright bg-brand-selected ring-2 ring-accent-line-bright/40"
                    : mine
                      ? "border-accent-line/40"
                      : "border-line"
                }`}
              >
                <span
                  className={`min-w-0 truncate text-left ${g.winner === g.a ? "font-bold text-ink" : "text-ink-muted"}`}
                >
                  {name(g.a)}
                </span>
                <span className="flex items-center justify-center font-num text-ink-body">
                  <span className={`w-6 text-right ${g.winner === g.a ? "font-bold text-ink" : ""}`}>{aWins}</span>
                  <span className="w-5 text-center text-ink-dim">–</span>
                  <span className={`w-6 text-left ${g.winner === g.b ? "font-bold text-ink" : ""}`}>{bWins}</span>
                </span>
                <span
                  className={`min-w-0 truncate text-right ${g.winner === g.b ? "font-bold text-ink" : "text-ink-muted"}`}
                >
                  {name(g.b)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
