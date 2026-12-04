"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/ui/Icon";
import { btnOutline, btnPrimary } from "@/components/ui";
import type { DraftState } from "@/domain/draft/draft";
import { canRaise, WAR_SECONDS } from "@/domain/modes/biddingWar";

/**
 * Bidding War's auction, in place of the bid pad: the price, who holds it,
 * and on your turn "Raise to $N" or "Drop out" with your clock running down.
 */
export default function BiddingWarPanel({
  draft,
  deadline,
  onRaise,
  onDrop,
}: {
  draft: DraftState;
  deadline: number | null;
  onRaise: () => void;
  onDrop: () => void;
}) {
  const war = draft.war;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [deadline]);
  if (!war) return null;

  const mine = war.turn === "user" && !war.out.user;
  const left = deadline ? Math.max(0, deadline - now) / 1000 : 0;
  const holder = war.leader === "user" ? "You" : war.leader === "cpu" ? "CPU" : null;
  const next = war.price + 1;

  return (
    <div className="flex w-full flex-col items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-400/5 px-4 py-4 text-center">
      <p className="text-2xs font-bold uppercase tracking-[0.16em] text-amber-300">
        <Icon name="gavel" /> Bidding war
      </p>
      <p className="font-mono text-4xl font-extrabold text-white" aria-live="polite">
        ${war.price}
      </p>
      <p className="text-sm text-neutral-300">
        {holder ? `${holder} ${holder === "You" ? "hold" : "holds"} it at $${war.price}` : "No bids yet"}
        {war.out.cpu ? " · CPU dropped out" : war.out.user ? " · you dropped out" : ""}
      </p>
      {mine ? (
        <>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-800" aria-hidden>
            <div
              className="h-full rounded-full bg-amber-400 transition-[width] duration-100"
              style={{ width: `${(left / WAR_SECONDS) * 100}%` }}
            />
          </div>
          <div className="flex w-full flex-wrap justify-center gap-2">
            <button type="button" className={btnPrimary} disabled={!canRaise(draft, "user")} onClick={onRaise}>
              Raise to ${next}
            </button>
            <button type="button" className={btnOutline} onClick={onDrop}>
              Drop out
            </button>
          </div>
          <p className="text-2xs text-neutral-500">
            {canRaise(draft, "user")
              ? `${Math.ceil(left)}s · run out and you drop`
              : `You can't afford $${next}, so you're out.`}
          </p>
        </>
      ) : (
        <p className="text-xs text-neutral-500">{war.out.user ? "You're out." : "CPU's turn…"}</p>
      )}
    </div>
  );
}
