import Eyebrow from "@/components/kit/Eyebrow";
import { tierText } from "@/components/ui/tierStyle";
import type { DraftState } from "@/domain/draft/draft";
import { giveTakeBoard, giveTakeToCome, pairGap, type PairOutcome } from "@/domain/modes/giveAndTake";
import type { Player } from "@/domain/types";

/**
 * Give and Take: the pairs so far, in the order they came up, with how each
 * one went, and the positions still to come (not who, nor in what order).
 * What's left at the end is worth nothing.
 */
export default function GiveTakeBoard({ draft, opponent = "CPU" }: { draft: DraftState; opponent?: string }) {
  const rows = giveTakeBoard(draft);
  const toCome = giveTakeToCome(draft);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="give-take-h" className="flex w-full flex-col gap-1.5">
      <Eyebrow as="h2" size="sm" className="text-neutral-400" id="give-take-h">
        Pairs so far
      </Eyebrow>
      <ol className="flex flex-col gap-1.5">
        {rows.map(({ pair, outcome, current }) => (
          <li
            key={pair.id}
            aria-current={current ? "step" : undefined}
            className={`flex min-w-0 items-center gap-2 rounded-lg border px-2 py-1.5 ${
              current ? "border-amber-400/60 bg-amber-400/10" : "border-neutral-800 bg-surface"
            }`}
          >
            <span className="w-6 shrink-0 text-center font-num text-3xs font-bold text-neutral-500">
              {pair.position}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <Name player={pair.better} />
              <Name player={pair.worse} dim />
            </span>
            <span className="shrink-0 text-right">
              <span className="block font-num text-xs font-bold text-amber-300">+{pairGap(pair)}</span>
              <Status outcome={outcome} current={current} opponent={opponent} />
            </span>
          </li>
        ))}
      </ol>
      {toCome.length > 0 && (
        <p className="rounded-lg border border-dashed border-neutral-800 px-2 py-1.5 text-xs text-neutral-400">
          Still to come, in a random order:{" "}
          <span className="font-num font-bold text-neutral-300">{toCome.join(" · ")}</span>
          <span className="block text-3xs text-neutral-500">
            {toCome.length === 1
              ? "The last pair: spend what you need on this one."
              : "Who's in them stays hidden until they're up."}
          </span>
        </p>
      )}
    </section>
  );
}

function Name({ player, dim = false }: { player: Player; dim?: boolean }) {
  const rating = tierText(player.rating);
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className={`min-w-0 truncate text-xs font-semibold ${dim ? "text-neutral-400" : "text-neutral-200"}`}>
        {player.name}
      </span>
      <span className={`shrink-0 font-rating text-xs font-bold ${rating.className}`} style={rating.style}>
        {player.rating}
      </span>
    </span>
  );
}

function Status({ outcome, current, opponent }: { outcome: PairOutcome | null; current: boolean; opponent: string }) {
  if (!outcome) return <span className="block text-3xs text-neutral-500">{current ? "Up now" : "To come"}</span>;
  const mine = outcome.winner === "user";
  const how = outcome.how === "money" ? " · more $ left" : outcome.how === "flip" ? " · coin flip" : "";
  return (
    <span className={`block text-3xs font-semibold ${mine ? "text-brand-400" : "text-red-400"}`}>
      {mine ? "You" : opponent} ${outcome.price}
      {how}
    </span>
  );
}
