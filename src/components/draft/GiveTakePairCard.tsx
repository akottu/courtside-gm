import Eyebrow from "@/components/kit/Eyebrow";
import PlayerCard from "@/components/draft/PlayerCard";
import type { GiveTakePair } from "@/domain/modes/giveAndTake";
import { pairGap } from "@/domain/modes/giveAndTake";

/**
 * Give and Take: the pair up for bid. Win the bid and the first one is yours;
 * the other one goes to the other side either way.
 */
export default function GiveTakePairCard({ pair, opponent = "CPU" }: { pair: GiveTakePair; opponent?: string }) {
  const gap = pairGap(pair);
  return (
    <div className="flex w-full flex-col gap-2">
      <Eyebrow className="text-center text-amber-300">
        {pair.position} · {gap === 0 ? "even pair" : `${gap}-point gap`}
      </Eyebrow>
      <div className="flex flex-col gap-1">
        <p className="text-2xs font-semibold text-neutral-400">Win the bid, he&rsquo;s yours</p>
        <PlayerCard player={pair.better} showRating size="md" />
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-2xs font-semibold text-neutral-400">The other side gets him</p>
        <PlayerCard player={pair.worse} showRating size="md" />
      </div>
      <p className="text-center text-2xs text-neutral-500">
        Lose the bid and it&rsquo;s the other way round: {opponent} gets the better one.
      </p>
    </div>
  );
}
