"use client";

import { netAdjustment, signed, type Adjustment } from "@/domain/draft/adjustments";
import TapTip from "@/components/ui/TapTip";

/**
 * A player's adjustments as one number: green for a net bonus, red for a net penalty, nothing with none. Hover
 * or tap it for the list it adds up from ("Out of position −3 · Chemistry +2 · Coach +1"), floating over the page
 * (TapTip).
 */
export default function NetAdjustment({
  items,
  face = "font-rating underline decoration-dotted decoration-1 underline-offset-2",
  className = "",
}: {
  items: Adjustment[];
  /** Its typeface and marking: the rating's face with a dotted underline (it opens a list), or plain, on a court card. */
  face?: string;
  className?: string;
}) {
  const net = netAdjustment(items);

  // Nothing to adjust: keep the column's width so every row's numbers line up.
  if (items.length === 0) return <span aria-hidden className={className} />;

  const tone = net > 0 ? "text-emerald-400" : net < 0 ? "text-red-400" : "text-neutral-500";
  const summary = items.map((a) => `${a.label} ${signed(a.amount)}`).join(", ");
  return (
    <TapTip
      label={`Adjustments ${signed(net)}: ${summary}`}
      className={`text-right ${face} ${tone} ${className}`}
      tip={items.map((a) => (
        <p key={a.label} className="flex justify-between gap-3">
          <span className="text-neutral-300">{a.label}</span>
          <span
            className={`shrink-0 whitespace-nowrap font-bold font-num ${a.amount > 0 ? "text-emerald-400" : "text-red-400"}`}
          >
            {signed(a.amount)}
          </span>
        </p>
      ))}
    >
      {signed(net)}
    </TapTip>
  );
}
