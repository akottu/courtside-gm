"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

interface TooltipProps {
  text: string;
  children: ReactNode;
}

/**
 * A lightweight tooltip that shows on hover (desktop) and tap (mobile).
 * Renders as a plain div that inherits its parent's size — never affects
 * layout. The tooltip bubble is absolute-positioned above the trigger.
 */
export default function Tooltip({ text, children }: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const show = useCallback(() => setVisible(true), []);
  const hide = useCallback(() => setVisible(false), []);

  // Dismiss on outside tap (mobile)
  useEffect(() => {
    if (!visible) return;
    function handleTouch(e: TouchEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setVisible(false);
      }
    }
    document.addEventListener("touchstart", handleTouch);
    return () => document.removeEventListener("touchstart", handleTouch);
  }, [visible]);

  if (!text) return <>{children}</>;

  return (
    <div
      ref={ref}
      className="relative"
      onMouseEnter={show}
      onMouseLeave={hide}
      onTouchStart={(e) => {
        e.stopPropagation();
        setVisible((v) => !v);
      }}
    >
      {children}
      {visible && (
        <div className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2">
          <div className="max-w-[200px] rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-2 text-center text-xs leading-snug text-neutral-300 shadow-xl">
            {text}
          </div>
          <div className="mx-auto h-0 w-0 border-x-[6px] border-t-[6px] border-x-transparent border-t-neutral-700" />
        </div>
      )}
    </div>
  );
}
