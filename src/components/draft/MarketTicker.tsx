import Eyebrow from "@/components/kit/Eyebrow";
import Icon from "@/components/ui/Icon";
import type { DraftState } from "@/domain/draft/draft";
import type { MarketTick } from "@/domain/modes/stockMarket";

/** Seconds each move spends crossing the ticker. */
const SECONDS_PER_MOVE = 3.5;

function Tick({ t }: { t: MarketTick }) {
  return (
    <span className={`shrink-0 pr-6 ${t.delta >= 0 ? "text-emerald-400" : "text-red-400"}`}>
      <Icon name={t.delta >= 0 ? "trending_up" : "trending_down"} /> {t.name}{" "}
      {t.delta >= 0 ? `+${t.delta}` : `−${-t.delta}`} <span className="text-neutral-400">{t.rating}</span>
    </span>
  );
}

/**
 * Stock Market's news ticker: the latest moves, newest first, running right
 * to left like the crawl on a news channel (still, for anyone who'd rather
 * nothing moved).
 */
export default function MarketTicker({ draft }: { draft: DraftState }) {
  if (!draft.market) return null;
  const recent = [...draft.market.ticks].reverse().slice(0, 12);
  return (
    <div className="flex items-center gap-3 overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950 py-2 pl-3 font-rating text-xs">
      <Eyebrow as="span" size="xs" className="z-10 shrink-0 bg-neutral-950 pr-1 text-neutral-500">
        {draft.phase === "done" ? "Closing bell" : "Market"}
      </Eyebrow>
      {recent.length === 0 ? (
        <span className="text-neutral-500">No moves yet: the market moves after every sale.</span>
      ) : (
        <div className="min-w-0 flex-1 overflow-hidden">
          {/* The moves twice over, so the crawl loops without a gap; restarts when a new move comes in. */}
          <div
            key={draft.market.ticks.length}
            className="animate-ticker flex w-max whitespace-nowrap"
            style={{ animationDuration: `${recent.length * SECONDS_PER_MOVE}s` }}
            aria-label={recent.map((t) => `${t.name} ${t.delta >= 0 ? "up" : "down"} ${Math.abs(t.delta)}`).join(", ")}
          >
            {[0, 1].map((copy) => (
              <span key={copy} className="flex" aria-hidden>
                {recent.map((t, i) => (
                  <Tick key={`${t.sale}-${t.playerId}-${i}`} t={t} />
                ))}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
