import Eyebrow from "@/components/kit/Eyebrow";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import { tierText } from "@/components/ui/tierStyle";
import type { DraftState } from "@/domain/draft/draft";
import { jerseyNumber } from "@/domain/types";
import { kitSeason } from "@/domain/players/jerseyEras";

/**
 * Open Book: every player still to come, in the order they'll come up (a
 * tie sends a player to the back, so the order can change). The CPU always
 * knew this; here you do too.
 */
export default function UpNext({ draft }: { draft: DraftState }) {
  if (draft.queue.length === 0) return null;
  return (
    <section aria-labelledby="up-next-h" className="flex flex-col gap-1.5">
      <Eyebrow as="h2" size="sm" className="text-neutral-400" id="up-next-h">
        Up next · in order
      </Eyebrow>
      <ol className="grid grid-cols-2 gap-1.5">
        {draft.queue.map((p, i) => {
          const rating = tierText(p.rating);
          return (
            <li
              key={`${p.id}-${i}`}
              className="flex min-w-0 items-center gap-1.5 rounded-lg border border-neutral-800 bg-surface py-1 pl-1 pr-2"
            >
              <span className="w-3 shrink-0 text-center font-num text-3xs text-neutral-500">{i + 1}</span>
              <PlayerSilhouette
                teams={p.teams}
                season={kitSeason(p)}
                number={jerseyNumber(p)}
                name={p.name}
                className="h-6 w-6"
              />
              <span className="font-player min-w-0 flex-1 truncate text-xs font-semibold text-neutral-200">
                {p.name}
              </span>
              <span className={`shrink-0 font-rating text-xs font-bold ${rating.className}`} style={rating.style}>
                {p.rating}
              </span>
              <span className="shrink-0 text-3xs text-neutral-500">{p.positions[0]}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
