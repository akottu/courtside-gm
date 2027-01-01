import { facilityFor } from "@/domain/modes/fullGm";
import { parseStyle, wornCourt } from "@/domain/progression/cosmetics";
import { playoffRoundName, type BracketSeries, type MonthResult } from "@/domain/modes/franchise";
import FranchiseRoster, { asFranchisePlayer } from "./FranchiseRoster";
import { seriesWins } from "./FranchisePlayoffs";

/** One playoff series: the score of every game, then both teams as they ended the month, on their courts. */
export default function FranchiseSeriesDetail({ result, series }: { result: MonthResult; series: BracketSeries }) {
  const rounds = Math.max(0, ...result.bracket.map((s) => s.round));
  const [a, b] = [series.a, series.b].map((id) => result.standings.find((t) => t.userId === id));
  const wins = seriesWins(series);
  const name = (t: typeof a) => t?.name ?? "GM";
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-neutral-800 bg-surface-sunken p-3.5">
      <p className="text-sm text-neutral-300">
        <span className="font-bold text-white">{playoffRoundName(series.round, rounds)}:</span> {name(a)} {wins[0]},{" "}
        {name(b)} {wins[1]}
      </p>

      {series.games?.length ? (
        <ol className="flex flex-col gap-1.5">
          {series.games.map((g, i) => (
            <li
              key={i}
              className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-lg border border-neutral-800 px-3 py-2 text-sm sm:grid-cols-[4.5rem_minmax(0,1fr)_auto_minmax(0,1fr)]"
            >
              <span className="text-xs font-semibold text-neutral-500">
                <span className="sm:hidden">G{i + 1}</span>
                <span className="hidden sm:inline">Game {i + 1}</span>
              </span>
              <span className={`truncate text-right ${g.a > g.b ? "font-bold text-white" : "text-neutral-400"}`}>
                {name(a)}
              </span>
              <span className="whitespace-nowrap text-center font-num">
                <span
                  className={`inline-block w-8 text-right ${g.a > g.b ? "font-bold text-white" : "text-neutral-500"}`}
                >
                  {g.a}
                </span>
                <span className="text-neutral-600"> – </span>
                <span
                  className={`inline-block w-8 text-left ${g.b > g.a ? "font-bold text-white" : "text-neutral-500"}`}
                >
                  {g.b}
                </span>
              </span>
              <span className={`truncate ${g.b > g.a ? "font-bold text-white" : "text-neutral-400"}`}>{name(b)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-xs text-neutral-500">Game-by-game scores weren&rsquo;t kept for this month.</p>
      )}

      <div className="flex flex-col gap-6">
        {[a, b].map((t, i) =>
          t?.roster ? (
            <div key={t.userId} className="flex min-w-0 flex-col gap-2">
              <p className="font-sans text-sm text-neutral-400">
                <span className="font-username text-base text-white">{t.name}</span> · #{t.rank} · power{" "}
                <span className="font-power font-bold text-white">{t.score.toFixed(1)}</span>
                {typeof t.money === "number" && (
                  <>
                    {" "}
                    · <span className="font-money font-bold text-brand-400">${t.money}</span> left (
                    {facilityFor(t.money).name})
                  </>
                )}
              </p>
              {/* As on the live page: the starters on their court, the coach and the bench as cards beside it. */}
              <FranchiseRoster
                players={t.roster.map(asFranchisePlayer)}
                paid={t.roster}
                coach={t.coach}
                court={wornCourt(parseStyle(t.avatar ?? null))}
              />
            </div>
          ) : (
            <p key={i} className="text-xs text-neutral-500">
              {name(t)}&rsquo;s roster wasn&rsquo;t kept for this month.
            </p>
          ),
        )}
      </div>
    </div>
  );
}
