import Icon from "@/components/ui/Icon";
import type { DraftState } from "@/domain/draft/draft";

/** Stock Market's news ticker: the latest moves, newest first. */
export default function MarketTicker({ draft }: { draft: DraftState }) {
  const ticks = draft.market?.ticks ?? [];
  if (!draft.market) return null;
  const recent = [...ticks].reverse().slice(0, 8);
  return (
    <div className="flex items-center gap-3 overflow-x-auto whitespace-nowrap rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2 font-mono text-xs">
      <span className="shrink-0 font-sans text-3xs font-bold uppercase tracking-widest text-neutral-500">
        {draft.phase === "done" ? "Closing bell" : "Market"}
      </span>
      {recent.length === 0 ? (
        <span className="text-neutral-500">No moves yet: the market moves after every sale.</span>
      ) : (
        recent.map((t, i) => (
          <span key={`${t.sale}-${t.playerId}-${i}`} className={t.delta >= 0 ? "text-emerald-400" : "text-red-400"}>
            <Icon name={t.delta >= 0 ? "trending_up" : "trending_down"} /> {t.name}{" "}
            {t.delta >= 0 ? `+${t.delta}` : `−${-t.delta}`} <span className="text-neutral-400">{t.rating}</span>
          </span>
        ))
      )}
    </div>
  );
}
