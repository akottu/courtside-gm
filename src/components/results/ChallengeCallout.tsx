"use client";

import type { ReactNode } from "react";
import Icon from "@/components/ui/Icon";
import type { ChallengeLinkState } from "@/hooks/useChallengeLink";

/**
 * The results page's main ask: send a friend this lineup to beat. They draft
 * from the same players, and the challenge page compares the two results.
 * `more` is the other ways to share (a ShareMenu), shown quietly under it.
 */
export default function ChallengeCallout({
  state,
  onChallenge,
  more,
}: {
  state: ChallengeLinkState;
  onChallenge: () => void;
  more?: ReactNode;
}) {
  const label =
    state === "creating"
      ? "Making your link…"
      : state === "copied"
        ? "Link copied! Paste it in the chat"
        : state === "shared"
          ? "Sent! Send it to someone else"
          : state === "failed"
            ? "That didn't work. Try again"
            : "Challenge a friend";
  const done = state === "copied" || state === "shared";
  return (
    <section
      aria-labelledby="challenge-callout-h"
      className="mx-auto flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-accent-line/40 bg-accent-fill/5 p-5 text-center"
    >
      <h2 id="challenge-callout-h" className="text-balance text-lg text-ink">
        Can your friends beat this five?
      </h2>
      <p className="text-balance text-sm text-ink-body">They draft from the same players. The better result wins.</p>
      <button
        onClick={onChallenge}
        disabled={state === "creating"}
        className={`flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-bold transition active:scale-[0.98] disabled:opacity-60 ${
          done
            ? "bg-success-fill text-black hover:bg-success-fill-bright"
            : "bg-accent-fill text-black hover:bg-accent-fill-bright"
        }`}
      >
        <Icon name={done ? "check" : "swords"} />
        {label}
      </button>
      {more}
    </section>
  );
}
