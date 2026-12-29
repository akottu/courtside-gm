"use client";

import Icon from "@/components/ui/Icon";
import { ORIGIN_LINKS, useGameOrigin, type GameOrigin } from "@/hooks/gameOrigin";

/**
 * Under the bid pad during a draft: back to where the game came from (Online
 * or New game) and Exit game (home). Leaving doesn't end the game.
 * Head-to-head and group games pass their origin; solo games read it.
 */
export default function GameNav({ origin }: { origin?: GameOrigin }) {
  const read = useGameOrigin();
  const from = origin ?? read;
  const back = ORIGIN_LINKS[from];
  const btn =
    "flex-1 rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2 text-center font-tab text-xs font-semibold text-neutral-400 transition hover:border-neutral-600 hover:text-white";
  return (
    <nav aria-label="Leave the draft" className="flex w-full max-w-sm gap-2">
      {from !== "home" && (
        <a href={back.href} className={btn}>
          {from === "online" ? (
            <>
              <Icon name="arrow_back" /> {back.label}
            </>
          ) : (
            back.label
          )}
        </a>
      )}
      <a href="/" className={btn}>
        Exit game
      </a>
    </nav>
  );
}
