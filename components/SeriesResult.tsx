import RecapBadge from "@/components/RecapBadge";
import type { SeriesResult as SeriesResultType } from "@/lib/simulation";

/** The parts of a series every mode's simulation produces. */
type SeriesLike = Pick<SeriesResultType, "userWins" | "cpuWins" | "winner"> & {
  games: { game: number; userScore: number; cpuScore: number; userWin: boolean }[];
};
import type { RecapSource } from "@/lib/useSeriesRecap";

interface SeriesResultProps {
  series: SeriesLike;
  /** The recap paragraph. Leave it out to hide the recap box. */
  narrative?: string;
  /** Replaces the "YOU WIN THE SERIES 4-2!" banner text. */
  resultText?: string;
  /** Replaces the "Game N" label on each row (Blacktop's single game is "Final"). */
  gameLabel?: (game: number) => string;
  recapSource?: RecapSource;
  /** Who the other side is; "CPU" unless this is a head-to-head match. */
  opponent?: string;
  /** Name for the player's side on each game row ("Your Squad" by default). */
  userLabel?: string;
  /** True while the AI recap is loading. */
  recapLoading?: boolean;
  /** Call to request an AI-generated recap. */
  onRequestAIRecap?: () => void;
}

export default function SeriesResult({ series, narrative, resultText, gameLabel, recapSource, opponent = "CPU", userLabel = "Your Squad", recapLoading, onRequestAIRecap }: SeriesResultProps) {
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
            <span className="text-sm font-medium text-neutral-400">{gameLabel ? gameLabel(g.game) : `Game ${g.game}`}</span>
            <span className="font-mono text-sm text-white">
              {userLabel} <strong className="text-base">{g.userScore}</strong> — {opponent === "CPU" ? "CPU Squad" : opponent}{" "}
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
          {resultText ??
            (userWonSeries
              ? `YOU WIN THE SERIES ${series.userWins}-${series.cpuWins}!`
              : `YOU LOSE THE SERIES ${series.userWins}-${series.cpuWins}`)}
        </p>
      </div>

      {narrative !== undefined && (
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-400">The Recap</p>
            {recapSource === "ai" && <RecapBadge source={recapSource} />}
          </div>
          {onRequestAIRecap && recapSource !== "ai" && (
            <button
              onClick={onRequestAIRecap}
              disabled={recapLoading}
              className="rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-1 text-[11px] font-semibold text-neutral-400 transition hover:border-amber-500/50 hover:text-amber-300 disabled:opacity-50"
            >
              {recapLoading ? "Analyzing…" : "✨ AI Analysis"}
            </button>
          )}
        </div>
        <p className="text-sm leading-relaxed text-neutral-300">{narrative}</p>
      </div>
      )}
    </div>
  );
}
