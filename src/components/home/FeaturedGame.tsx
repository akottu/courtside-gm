import Icon from "@/components/ui/Icon";
import { card } from "@/components/ui";

/**
 * Featured game of the week: an online game worth watching, with a video of how it went. Not running yet, so it
 * says it's coming.
 */
export default function FeaturedGame({ className = "" }: { className?: string }) {
  return (
    <section aria-labelledby="fgame-h" className={`${card} flex min-w-0 flex-col gap-1.5 px-4 py-3 ${className}`}>
      <h2
        id="fgame-h"
        className="flex items-baseline justify-between gap-2 text-3xs font-bold uppercase tracking-[0.16em] text-neutral-500"
      >
        <span className="truncate">Featured game · this week</span>
        <span className="shrink-0 font-bold normal-case tracking-normal text-neutral-500">Coming soon</span>
      </h2>
      <p className="flex flex-1 items-center gap-3 text-sm text-neutral-400">
        <Icon name="sports_esports" className="shrink-0 text-2xl text-neutral-600" />
        <span className="min-w-0">
          Each week, the best online game on Courtside GM, with a video of how it played out.
        </span>
      </p>
    </section>
  );
}
