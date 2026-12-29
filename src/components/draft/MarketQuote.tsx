import Icon from "@/components/ui/Icon";
import type { DraftState } from "@/domain/draft/draft";
import { MARKET_TREND_HIT, ratingByRound } from "@/domain/modes/stockMarket";
import Sparkline from "./Sparkline";
import type { Player } from "@/domain/types";

const PCT = Math.round(MARKET_TREND_HIT * 100);

/** Stock Market's quote for the player up: open, now, the change, his path so far, and his arrow. */
export default function MarketQuote({ draft, player }: { draft: DraftState; player: Player }) {
  const m = draft.market;
  if (!m) return null;
  const open = m.open[player.id] ?? player.rating;
  const change = player.rating - open;
  const trend = m.trend[player.id];
  return (
    <div className="flex w-full items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs">
      <div>
        <span className="text-neutral-500">Open</span> <span className="font-rating text-neutral-300">{open}</span>{" "}
        <span className="text-neutral-500">Now</span>{" "}
        <span className="font-rating font-bold text-white">{player.rating}</span>{" "}
        <span
          className={`font-rating ${change > 0 ? "text-emerald-400" : change < 0 ? "text-red-400" : "text-neutral-500"}`}
        >
          {change > 0 ? `+${change}` : change < 0 ? `−${-change}` : "±0"}
        </span>
      </div>
      {m.ticks.length === 0 ? (
        <span className="text-3xs text-neutral-600">No moves yet</span>
      ) : (
        <Sparkline path={ratingByRound(draft, player.id)} />
      )}
      <span
        className={`font-semibold ${trend === 1 ? "text-emerald-400" : "text-red-400"}`}
        title={`His next move goes this way ${PCT}% of the time`}
      >
        <Icon name={trend === 1 ? "trending_up" : "trending_down"} /> {trend === 1 ? "Up" : "Down"}
      </span>
    </div>
  );
}
