import type { SeriesResult as SeriesResultType } from "@/lib/simulation";

export type RecapSource = "loading" | "ai" | "template";

interface SeriesResultProps {
  series: SeriesResultType;
  narrative?: string;
  recapSource?: RecapSource;
}

export default function SeriesResult({ series, narrative, recapSource = "template" }: SeriesResultProps) {
  const userWonSeries = series.winner === "user";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        {series.games.map((g, i) => (
          <div
            key={g.game}
            style={{ animationDelay: `${i * 90}ms` }}
            className={`animate-slide-in flex items-center justify-between rounded-xl border px-4 py-3 ${
              g.userWin ? "border-amber-500/40 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/40"
            }`}
          >
            <span className="text-sm font-medium text-neutral-400">Game {g.game}</span>
            <span className="font-mono text-sm text-white">
              Your Squad <strong className="text-base">{g.userScore}</strong> — CPU Squad{" "}
              <strong className="text-base">{g.cpuScore}</strong>
            </span>
            <span className={`text-lg font-bold ${g.userWin ? "text-emerald-400" : "text-red-500"}`}>
              {g.userWin ? "✓" : "✗"}
            </span>
          </div>
        ))}
      </div>

      <div
        className={`animate-pop rounded-2xl border-2 p-6 text-center ${
          userWonSeries ? "border-amber-400 bg-amber-500/10" : "border-neutral-700 bg-neutral-900"
        }`}
      >
        <p className="text-sm uppercase tracking-widest text-neutral-400">Final Result</p>
        <p className={`mt-1 text-3xl font-extrabold ${userWonSeries ? "text-amber-400" : "text-neutral-300"}`}>
          {userWonSeries
            ? `YOU WIN THE SERIES ${series.userWins}-${series.cpuWins}!`
            : `YOU LOSE THE SERIES ${series.userWins}-${series.cpuWins}`}
        </p>
      </div>

      {(recapSource === "loading" || narrative) && (
        <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5">
          <div className="mb-2 flex items-center gap-2">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-400">The Recap</p>
            {recapSource === "ai" && (
              <span className="rounded-full border border-amber-500/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                AI
              </span>
            )}
          </div>
          {recapSource === "loading" ? (
            <p className="animate-pulse text-sm text-neutral-500">Writing the recap…</p>
          ) : (
            <p className="text-sm leading-relaxed text-neutral-300">{narrative}</p>
          )}
        </div>
      )}
    </div>
  );
}
