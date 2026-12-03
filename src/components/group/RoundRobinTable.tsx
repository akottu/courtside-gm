import type { GroupResults, GroupState } from "@/domain/pvp/groupDraft";

interface Props {
  results: GroupResults;
  state: GroupState;
  mySeat: number;
}

/** Sealed List's finish: the round robin's standings, then every series it was decided by. */
export default function RoundRobinTable({ results, state, mySeat }: Props) {
  const table = results.table ?? [];
  const games = results.games ?? [];
  const name = (seat: number) => (seat === mySeat ? "You" : (state.seats[seat]?.name ?? "GM"));
  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto rounded-xl border border-neutral-800">
        <table className="w-full min-w-[320px] text-left text-sm">
          <thead className="bg-neutral-900 text-2xs uppercase tracking-wider text-neutral-500">
            <tr>
              <th className="px-3 py-2 font-bold">#</th>
              <th className="px-3 py-2 font-bold">GM</th>
              <th className="px-3 py-2 text-right font-bold">Series</th>
              <th className="px-3 py-2 text-right font-bold">+/−</th>
            </tr>
          </thead>
          <tbody>
            {table.map((row) => (
              <tr
                key={row.seat}
                className={`border-t border-neutral-800/70 ${row.seat === mySeat ? "bg-brand-500/5" : ""}`}
              >
                <td className="px-3 py-2 font-mono text-xs text-neutral-500">{results.place[row.seat]}</td>
                <td className="px-3 py-2 font-semibold text-white">{name(row.seat)}</td>
                <td className="px-3 py-2 text-right font-mono text-neutral-200">
                  {row.wins}–{row.losses}
                </td>
                <td
                  className={`px-3 py-2 text-right font-mono ${row.pointDiff > 0 ? "text-emerald-400" : row.pointDiff < 0 ? "text-red-400" : "text-neutral-400"}`}
                >
                  {row.pointDiff > 0 ? "+" : ""}
                  {row.pointDiff}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {games.map((g) => {
          if (g.b === null || !g.series) return null;
          const aWins = g.series.userWins;
          const bWins = g.series.cpuWins;
          return (
            <li
              key={`${g.a}-${g.b}`}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${
                g.a === mySeat || g.b === mySeat ? "border-brand-500/40" : "border-neutral-800"
              }`}
            >
              <span className={`min-w-0 truncate ${g.winner === g.a ? "font-bold text-white" : "text-neutral-400"}`}>
                {name(g.a)}
              </span>
              <span className="shrink-0 font-mono text-xs text-neutral-300">
                {aWins}–{bWins}
              </span>
              <span
                className={`min-w-0 truncate text-right ${g.winner === g.b ? "font-bold text-white" : "text-neutral-400"}`}
              >
                {name(g.b)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
