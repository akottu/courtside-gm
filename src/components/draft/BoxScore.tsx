import type { GameBox, TeamBox } from "@/domain/simulation/boxScore";

/**
 * One game's box score: the quarter line (when the mode has quarters), then
 * a PTS/REB/AST table per team with a totals row. Every total is the sum of
 * the rows above it, and points add up to the final score (src/domain/simulation/boxScore).
 */
export default function BoxScore({ box, userLabel, oppLabel }: { box: GameBox; userLabel: string; oppLabel: string }) {
  return (
    <div className="flex flex-col gap-3 px-3 pb-3 pt-1 sm:px-4">
      {box.user.quarters && box.cpu.quarters && (
        <div className="overflow-x-auto">
          <table className="w-full font-mono text-[11px]">
            <thead>
              <tr className="text-neutral-600">
                <th className="py-1 text-left font-semibold"> </th>
                {["Q1", "Q2", "Q3", "Q4"].map((q) => (
                  <th key={q} className="w-9 py-1 text-right font-semibold">
                    {q}
                  </th>
                ))}
                <th className="w-11 py-1 text-right font-semibold">T</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  [userLabel, box.user, "text-amber-300"],
                  [oppLabel, box.cpu, "text-neutral-300"],
                ] as const
              ).map(([label, team, color]) => (
                <tr key={label} className="border-t border-neutral-800/70">
                  <td className={`max-w-0 truncate py-1 pr-2 text-left font-sans font-semibold ${color}`}>{label}</td>
                  {team.quarters!.map((q, i) => (
                    <td key={i} className="py-1 text-right text-neutral-400">
                      {q}
                    </td>
                  ))}
                  <td className="py-1 text-right font-bold text-white">{team.pts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <TeamTable label={userLabel} team={box.user} accent="text-amber-400" />
        <TeamTable label={oppLabel} team={box.cpu} accent="text-neutral-300" />
      </div>
    </div>
  );
}

function TeamTable({ label, team, accent }: { label: string; team: TeamBox; accent: string }) {
  const top = Math.max(...team.lines.map((l) => l.pts));
  return (
    <div className="min-w-0 rounded-lg border border-neutral-800 bg-neutral-950/60">
      <table className="w-full table-fixed text-[11px]">
        <thead>
          <tr className="text-neutral-600">
            <th className={`truncate px-2 py-1.5 text-left text-[10px] font-bold uppercase tracking-wider ${accent}`}>
              {label}
            </th>
            <th className="w-9 py-1.5 text-right font-semibold">PTS</th>
            <th className="w-9 py-1.5 text-right font-semibold">REB</th>
            <th className="w-10 py-1.5 pr-2 text-right font-semibold">AST</th>
          </tr>
        </thead>
        <tbody className="font-mono">
          {team.lines.map((l) => (
            <tr key={`${l.slot}-${l.name}`} className="border-t border-neutral-800/60">
              <td className="truncate px-2 py-1 font-sans text-neutral-200">
                <span className="mr-1.5 inline-block w-7 font-mono text-[9px] text-neutral-600">{l.slot}</span>
                {l.name}
              </td>
              <td className={`py-1 text-right ${l.pts === top ? "font-bold text-white" : "text-neutral-300"}`}>
                {l.pts}
              </td>
              <td className="py-1 text-right text-neutral-400">{l.reb}</td>
              <td className="py-1 pr-2 text-right text-neutral-400">{l.ast}</td>
            </tr>
          ))}
          <tr className="border-t border-neutral-700 font-bold">
            <td className="px-2 py-1 font-sans text-[10px] uppercase tracking-wider text-neutral-500">Totals</td>
            <td className="py-1 text-right text-white">{team.pts}</td>
            <td className="py-1 text-right text-neutral-300">{team.reb}</td>
            <td className="py-1 pr-2 text-right text-neutral-300">{team.ast}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
