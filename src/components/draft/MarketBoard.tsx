import Icon from "@/components/ui/Icon";
import TierRating from "@/components/ui/TierRating";
import type { DraftState } from "@/domain/draft/draft";

/**
 * Stock Market's board: every player still to be sold, by rating, with his
 * change since the open and his arrow. Not the order they come up in.
 */
export default function MarketBoard({ draft }: { draft: DraftState }) {
  const m = draft.market;
  if (!m || draft.phase === "done") return null;
  const unsold = [
    ...(draft.currentPlayer && draft.phase === "bidding" ? [draft.currentPlayer] : []),
    ...draft.queue,
  ].sort((a, b) => b.rating - a.rating);
  return (
    <section aria-label="The board" className="w-full rounded-xl border border-neutral-800 bg-neutral-950 p-2">
      <h3 className="px-1 pb-1.5 text-3xs font-bold uppercase tracking-widest text-neutral-500">
        On the board · {unsold.length} left, order hidden
      </h3>
      <ul className="flex flex-col">
        {unsold.map((p) => {
          const change = p.rating - (m.open[p.id] ?? p.rating);
          const up = m.trend[p.id] === 1;
          return (
            <li
              key={p.id}
              className={`flex items-center gap-2 rounded-lg px-1.5 py-1 text-xs ${
                p.id === draft.currentPlayer?.id ? "bg-brand-500/10" : ""
              }`}
            >
              <span className="min-w-0 flex-1 truncate text-neutral-200">
                {p.name} <span className="text-3xs text-neutral-500">{p.positions.join("/")}</span>
              </span>
              <TierRating rating={p.rating} className="w-7 text-right font-mono font-bold" />
              <span
                className={`w-8 text-right font-mono ${
                  change > 0 ? "text-emerald-400" : change < 0 ? "text-red-400" : "text-neutral-600"
                }`}
              >
                {change > 0 ? `+${change}` : change < 0 ? `−${-change}` : "±0"}
              </span>
              <Icon
                name={up ? "trending_up" : "trending_down"}
                className={up ? "text-emerald-400" : "text-red-400"}
                title={up ? "Trending up" : "Trending down"}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
