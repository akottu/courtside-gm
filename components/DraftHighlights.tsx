import type { Player, RosterEntry } from "@/lib/types";

interface WonBid {
  player: Player;
  bid: number;
}

interface DraftHighlightsProps {
  /** The user's drafted players. */
  roster: RosterEntry[];
  /** Players the user won with a real bid (> $0, not passed or auto-awarded). */
  wonBids: WonBid[];
}

/**
 * MVP / Steal / Big Spend tiles shown on every results screen. A player only
 * appears once: Steal skips the MVP, Big Spend skips both.
 */
export default function DraftHighlights({ roster, wonBids }: DraftHighlightsProps) {
  const mvp = roster.length > 0 ? roster.reduce((best, e) => (e.player.rating > best.player.rating ? e : best)) : null;
  const cheapest = wonBids.slice().sort((a, b) => a.bid - b.bid)[0] ?? null;
  const priciest = wonBids.slice().sort((a, b) => b.bid - a.bid)[0] ?? null;
  const steal = cheapest && mvp && cheapest.player.id === mvp.player.id ? null : cheapest;
  const bigSpend =
    priciest && ((steal && priciest.player.id === steal.player.id) || (mvp && priciest.player.id === mvp.player.id))
      ? null
      : priciest;

  if (!mvp && !steal && !bigSpend) return null;

  return (
    <div className="mx-auto w-full max-w-md">
      <h3 className="mb-2 text-center text-xs font-bold uppercase tracking-widest text-neutral-500">Draft Highlights</h3>
      <div className="grid grid-cols-3 gap-2">
        {mvp && (
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 px-3 py-2.5 text-center">
            <p className="text-[10px] font-semibold uppercase text-neutral-500">MVP</p>
            <p className="mt-1 text-sm font-bold text-amber-400">{mvp.player.name.split(" ").pop()}</p>
            <p className="text-[11px] text-neutral-500">{mvp.player.rating} OVR</p>
          </div>
        )}
        {steal && (
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 px-3 py-2.5 text-center">
            <p className="text-[10px] font-semibold uppercase text-neutral-500">Steal</p>
            <p className="mt-1 text-sm font-bold text-emerald-400">{steal.player.name.split(" ").pop()}</p>
            <p className="text-[11px] text-neutral-500">${steal.bid}</p>
          </div>
        )}
        {bigSpend && (
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 px-3 py-2.5 text-center">
            <p className="text-[10px] font-semibold uppercase text-neutral-500">Big Spend</p>
            <p className="mt-1 text-sm font-bold text-red-400">{bigSpend.player.name.split(" ").pop()}</p>
            <p className="text-[11px] text-neutral-500">${bigSpend.bid}</p>
          </div>
        )}
      </div>
    </div>
  );
}
