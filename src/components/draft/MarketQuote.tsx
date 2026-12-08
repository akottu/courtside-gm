import Icon from "@/components/ui/Icon";
import type { DraftState } from "@/domain/draft/draft";
import { MARKET_TREND_HIT, ratingPath } from "@/domain/modes/stockMarket";
import type { Player } from "@/domain/types";

const PCT = Math.round(MARKET_TREND_HIT * 100);

/** A small line of a player's rating over the draft. */
function Sparkline({ path }: { path: number[] }) {
  if (path.length < 2) return <span className="text-3xs text-neutral-600">No moves yet</span>;
  const w = 96;
  const h = 24;
  const lo = Math.min(...path);
  const hi = Math.max(...path);
  const span = Math.max(1, hi - lo);
  const pts = path.map((r, i) => `${(i / (path.length - 1)) * w},${h - 2 - ((r - lo) / span) * (h - 4)}`).join(" ");
  const up = path[path.length - 1] >= path[0];
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden
      className={up ? "text-emerald-400" : "text-red-400"}
    >
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

/** Stock Market's quote for the player up: open, now, the change, his path so far, and his arrow. */
export default function MarketQuote({ draft, player }: { draft: DraftState; player: Player }) {
  const m = draft.market;
  if (!m) return null;
  const open = m.open[player.id] ?? player.rating;
  const change = player.rating - open;
  const trend = m.trend[player.id];
  return (
    <div className="flex w-full items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs">
      <div className="font-mono">
        <span className="text-neutral-500">Open</span> <span className="text-neutral-300">{open}</span>{" "}
        <span className="text-neutral-500">Now</span> <span className="font-bold text-white">{player.rating}</span>{" "}
        <span className={change > 0 ? "text-emerald-400" : change < 0 ? "text-red-400" : "text-neutral-500"}>
          {change > 0 ? `+${change}` : change < 0 ? `−${-change}` : "±0"}
        </span>
      </div>
      <Sparkline path={ratingPath(draft, player.id)} />
      <span
        className={`font-semibold ${trend === 1 ? "text-emerald-400" : "text-red-400"}`}
        title={`His next move goes this way ${PCT}% of the time`}
      >
        <Icon name={trend === 1 ? "trending_up" : "trending_down"} /> {trend === 1 ? "Up" : "Down"}
      </span>
    </div>
  );
}
