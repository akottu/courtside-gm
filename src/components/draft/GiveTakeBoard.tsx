import { tierText } from "@/components/ui/tierStyle";
import type { DraftState } from "@/domain/draft/draft";
import { giveTakeBoard, pairGap, type PairOutcome } from "@/domain/modes/giveAndTake";
import type { Player } from "@/domain/types";

/**
 * Give and Take: all five pairs, shown from the start in the order they come
 * up, with how each one went. Plan where your money goes: what's left at the
 * end is worth nothing.
 */
export default function GiveTakeBoard({ draft, opponent = "CPU" }: { draft: DraftState; opponent?: string }) {
  const rows = giveTakeBoard(draft);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="give-take-h" className="flex w-full flex-col gap-1.5">
      <h2 id="give-take-h" className="text-2xs font-bold uppercase tracking-[0.14em] text-neutral-400">
        All five pairs · in order
      </h2>
      <ol className="flex flex-col gap-1.5">
        {rows.map(({ pair, outcome, current }) => (
          <li
            key={pair.id}
            aria-current={current ? "step" : undefined}
            className={`flex min-w-0 items-center gap-2 rounded-lg border px-2 py-1.5 ${
              current ? "border-amber-400/60 bg-amber-400/10" : "border-neutral-800 bg-surface"
            }`}
          >
            <span className="w-6 shrink-0 text-center font-mono text-3xs font-bold text-neutral-500">
              {pair.position}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <Name player={pair.better} />
              <Name player={pair.worse} dim />
            </span>
            <span className="shrink-0 text-right">
              <span className="block font-mono text-xs font-bold text-amber-300">+{pairGap(pair)}</span>
              <Status outcome={outcome} current={current} opponent={opponent} />
            </span>
          </li>
        ))}
      </ol>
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
      <span className={`shrink-0 font-mono text-xs font-bold ${rating.className}`} style={rating.style}>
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
