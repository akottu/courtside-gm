"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";

interface TooltipProps {
  text: string;
  children: ReactNode;
}

/**
 * A lightweight tooltip that shows on hover (desktop) and tap (mobile).
 * Styled to match the game's dark theme.
 */
export default function Tooltip({ text, children }: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setVisible(true);
  }, []);

  const hide = useCallback(() => {
    timeoutRef.current = setTimeout(() => setVisible(false), 150);
  }, []);

  const toggle = useCallback(() => {
    setVisible((v) => !v);
  }, []);

  if (!text) return <>{children}</>;

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={show}
      onMouseLeave={hide}
      onTouchStart={(e) => {
        e.stopPropagation();
        toggle();
      }}
    >
      {children}
      {visible && (
        <div className="absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 whitespace-normal">
          <div className="max-w-[200px] rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-2 text-center text-xs text-neutral-300 shadow-xl">
            {text}
          </div>
          {/* Caret */}
          <div className="mx-auto h-0 w-0 border-x-[6px] border-t-[6px] border-x-transparent border-t-neutral-700" />
        </div>
      )}
    </div>
  );
}
