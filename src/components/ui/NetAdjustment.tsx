"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { netAdjustment, signed, type Adjustment } from "@/domain/draft/adjustments";
import { popoverPlace } from "@/components/ui/popoverPlace";

/**
 * A player's adjustments as one number: green for a net bonus, red for a net penalty, nothing with none. Hover
 * or tap it for the list it adds up from ("Out of position −3 · Chemistry +2 · Coach +1"). The list floats over
 * the page (not inside the row), so a court's edge never cuts it off, and it's kept inside the screen: it hangs
 * below the number, ending at its right edge, and slides right (or flips above) when there's no room.
 */
export default function NetAdjustment({
  items,
  face = "font-num font-bold underline decoration-dotted decoration-1 underline-offset-2",
  className = "",
}: {
  items: Adjustment[];
  /** Its typeface and marking: the number face with a dotted underline (it opens a list), or the rating's face, plain, on a card. */
  face?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<{ left: number; right: number; top: number; bottom: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const net = netAdjustment(items);

  useEffect(() => {
    if (!open) return;
    const place = () => {
      const r = button.current?.getBoundingClientRect();
      if (r) setAt({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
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

  // Keep the list on screen: measured after it renders, then moved before the browser paints.
  useLayoutEffect(() => {
    const el = tip.current;
    if (!el || !at) return;
    const { left, top } = popoverPlace(
      at,
      { width: el.offsetWidth, height: el.offsetHeight },
      { width: window.innerWidth, height: window.innerHeight },
    );
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  });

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
        className={`text-right ${face} ${tone} ${className}`}
      >
        {signed(net)}
      </button>
      {open &&
        at &&
        createPortal(
          <div
            ref={tip}
            role="tooltip"
            className="pointer-events-none fixed z-popover max-w-[calc(100vw-16px)] rounded-lg border border-neutral-700 bg-neutral-900/95 px-2.5 py-1.5 text-2xs shadow-lg"
            style={{ left: at.right, top: at.bottom + 4 }}
          >
            {items.map((a) => (
              <p key={a.label} className="flex justify-between gap-3">
                <span className="text-neutral-300">{a.label}</span>
                <span
                  className={`shrink-0 whitespace-nowrap font-bold font-num ${a.amount > 0 ? "text-emerald-400" : "text-red-400"}`}
                >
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
