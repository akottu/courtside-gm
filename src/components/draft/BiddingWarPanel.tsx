"use client";

import Eyebrow from "@/components/kit/Eyebrow";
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
  opponent = "CPU",
  seconds = WAR_SECONDS,
  disabled = false,
}: {
  draft: DraftState;
  deadline: number | null;
  onRaise: () => void;
  onDrop: () => void;
  /** Who the other side is; "CPU" unless this is a head-to-head match. */
  opponent?: string;
  /** How long each turn's clock runs (the bar's full width). */
  seconds?: number;
  /** While a move is being sent. */
  disabled?: boolean;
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
  const holder = war.leader === "user" ? "You" : war.leader === "cpu" ? opponent : null;
  const next = war.price + 1;

  return (
    <div className="flex w-full flex-col items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-400/5 px-4 py-4 text-center">
      <Eyebrow size="sm" className="text-amber-300">
        <Icon name="gavel" /> Bidding war
      </Eyebrow>
      <p className="font-money text-4xl font-extrabold text-white" aria-live="polite">
        ${war.price}
      </p>
      <p className="text-sm text-neutral-300">
        {holder ? `${holder} ${holder === "You" ? "hold" : "holds"} it at $${war.price}` : "No bids yet"}
        {war.out.cpu ? ` · ${opponent} dropped out` : war.out.user ? " · you dropped out" : ""}
      </p>
      {mine ? (
        <>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-800" aria-hidden>
            <div
              className="h-full rounded-full bg-amber-400 transition-[width] duration-100"
              style={{ width: `${Math.min(100, (left / seconds) * 100)}%` }}
            />
          </div>
          <div className="flex w-full flex-wrap justify-center gap-2">
            <button
              type="button"
              className={btnPrimary}
              disabled={disabled || !canRaise(draft, "user")}
              onClick={onRaise}
            >
              Raise to ${next}
            </button>
            <button type="button" className={btnOutline} disabled={disabled} onClick={onDrop}>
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
        <p className="text-xs text-neutral-500">{war.out.user ? "You're out." : `${opponent}'s turn…`}</p>
      )}
    </div>
  );
}
