"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { netAdjustment, signed, type Adjustment } from "@/domain/draft/adjustments";

/**
 * A player's adjustments as one number: green for a net bonus, red for a net penalty, nothing with none. Hover
 * or tap it for the list it adds up from ("Out of position −3 · Chemistry +2 · Coach +1"). The list floats over
 * the page (not inside the row), so a court's edge never cuts it off.
 */
export default function NetAdjustment({ items, className = "" }: { items: Adjustment[]; className?: string }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const net = netAdjustment(items);

  useEffect(() => {
    if (!open) return;
    const place = () => {
      const r = button.current?.getBoundingClientRect();
      if (r) setAt({ left: r.right, top: r.bottom + 4 });
    };
    place();
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (e.target instanceof Node && button.current?.contains(e.target)) return;
      setOpen(false);
    };
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  // Nothing to adjust: keep the column's width so every row's numbers line up.
  if (items.length === 0) return <span aria-hidden className={className} />;

  const tone = net > 0 ? "text-emerald-400" : net < 0 ? "text-red-400" : "text-neutral-500";
  const summary = items.map((a) => `${a.label} ${signed(a.amount)}`).join(", ");
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={`Adjustments ${signed(net)}: ${summary}`}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        // Hover opens it with a mouse; a tap (which a phone also reports as hovering) only toggles it.
        onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
        className={`text-right font-bold tabular-nums underline decoration-dotted decoration-1 underline-offset-2 ${tone} ${className}`}
      >
        {signed(net)}
      </button>
      {open &&
        at &&
        createPortal(
          <div
            role="tooltip"
            className="pointer-events-none fixed z-popover -translate-x-full rounded-lg border border-neutral-700 bg-neutral-900/95 px-2.5 py-1.5 text-2xs shadow-lg"
            style={{ left: at.left, top: at.top }}
          >
            {items.map((a) => (
              <p key={a.label} className="flex justify-between gap-3 whitespace-nowrap">
                <span className="text-neutral-300">{a.label}</span>
                <span className={`font-bold tabular-nums ${a.amount > 0 ? "text-emerald-400" : "text-red-400"}`}>
                  {signed(a.amount)}
                </span>
              </p>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
