"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { firstDraftHeadline } from "@/domain/draft/firstDraft";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import type { SeriesResult } from "@/domain/simulation/simulation";
import { useAuth } from "@/hooks/AuthContext";

/**
 * The top of a guest's first-draft result (src/domain/draft/firstDraft): how it went in a word and game by game,
 * running it back, today's Daily Draft as the next thing to play, and signing in to keep it. The rest of the
 * results page (the series, the lineups, sharing) follows as for any game.
 */
export default function FirstDraftResult({
  series,
  onRunItBack,
  onGo,
}: {
  series: SeriesResult;
  onRunItBack: () => void;
  /** Goes to a page (the results page navigates its own way: see its handlePlayAgain). */
  onGo: (href: string) => void;
}) {
  const { user, signInWithGoogle } = useAuth();
  const { theme, dateLabel } = dailyTheme();
  return (
    <section
      aria-labelledby="first-draft-h"
      className="mx-auto w-full max-w-md rounded-3xl border border-accent-line/40 bg-accent-fill/10 p-5 text-center"
    >
      <Eyebrow size="sm" className="text-accent">
        Your first draft
      </Eyebrow>
      <h2 id="first-draft-h" className="mt-1 text-3xl font-title font-black text-ink">
        {firstDraftHeadline(series.userWins, series.cpuWins)} · {series.userWins}-{series.cpuWins}
      </h2>
      <ol aria-label="Each game" className="mt-3 flex justify-center gap-1.5">
        {series.games.map((g) => (
          <li
            key={g.game}
            aria-label={`Game ${g.game}: ${g.userWin ? "won" : "lost"} ${g.userScore}-${g.cpuScore}`}
            className={`grid h-8 w-8 place-items-center rounded-md text-xs font-black ${
              g.userWin ? "bg-success-fill/20 text-success-soft" : "bg-danger-fill/20 text-danger-soft"
            }`}
          >
            {g.userWin ? "W" : "L"}
          </li>
        ))}
      </ol>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          onClick={onRunItBack}
          className="h-12 rounded-xl bg-accent-fill font-bold text-black transition hover:bg-accent-fill-bright"
        >
          Run it back
        </button>
        <button
          onClick={() => onGo(`/draft?daily=${dateLabel}`)}
          className="h-12 rounded-xl border border-white/20 font-bold text-ink transition hover:bg-white/5"
        >
          Today&apos;s draft
        </button>
      </div>
      <p className="mt-3 text-sm text-ink-body">
        Today&apos;s draft is <strong className="text-ink">{theme.name}</strong>: everyone gets the same pool, and you
        see where you rank.
      </p>
      {!user && (
        <button
          onClick={() => void signInWithGoogle()}
          className="mt-3 text-sm font-semibold text-accent-soft underline-offset-2 hover:underline"
        >
          Sign in with Google to keep this team and your record
        </button>
      )}
    </section>
  );
}
