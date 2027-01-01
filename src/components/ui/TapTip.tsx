"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { popoverPlace } from "@/components/ui/popoverPlace";

/**
 * Something small that explains itself: hover it with a mouse or tap it for `tip`, in body text (font-sans). The tip floats over the page (not
 * inside its row or card), so a court's edge never cuts it off, and it's kept inside the screen (popoverPlace): it
 * hangs below, ending at the trigger's right edge, and slides or flips when there's no room. A tap outside it or
 * Escape closes it. The tap doesn't reach what the trigger sits in (a card that would open).
 */
export default function TapTip({
  label,
  tip,
  className = "",
  tipClassName = "",
  children,
}: {
  /** What a screen reader says for the trigger: the tip in words. */
  label: string;
  tip: ReactNode;
  className?: string;
  /** Extra classes for the floating tip (its width, its type). */
  tipClassName?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<{ left: number; right: number; top: number; bottom: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const float = useRef<HTMLDivElement>(null);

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

  // Keep the tip on screen: measured after it renders, then moved before the browser paints.
  useLayoutEffect(() => {
    const el = float.current;
    if (!el || !at) return;
    const { left, top } = popoverPlace(
      at,
      { width: el.offsetWidth, height: el.offsetHeight },
      { width: window.innerWidth, height: window.innerHeight },
    );
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  });

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        // Hover opens it with a mouse; a tap (which a phone also reports as hovering) only toggles it.
        onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
        className={className}
      >
        {children}
      </button>
      {open &&
        at &&
        createPortal(
          <div
            ref={float}
            role="tooltip"
            className={`pointer-events-none fixed z-popover max-w-[calc(100vw-16px)] rounded-lg border border-neutral-700 bg-neutral-900/95 px-2.5 py-1.5 font-sans text-xs shadow-lg ${tipClassName}`}
            style={{ left: at.right, top: at.bottom + 4 }}
          >
            {tip}
          </div>,
          document.body,
        )}
    </>
  );
}
