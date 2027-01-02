"use client";

import { useEffect, useRef, useState } from "react";

interface CountdownTimerProps {
  seconds: number;
  onExpire: () => void;
  label?: string;
}

// Reads onExpire from a ref rather than the effect's closure so the timer
// always fires with the latest callback (e.g. the latest bid amount)
// without restarting the countdown on every re-render.
export default function CountdownTimer({ seconds, onExpire, label }: CountdownTimerProps) {
  const [remaining, setRemaining] = useState(seconds);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    const start = Date.now();
    setRemaining(seconds);
    const interval = setInterval(() => {
      const left = Math.max(0, seconds - (Date.now() - start) / 1000);
      setRemaining(left);
      if (left <= 0) {
        clearInterval(interval);
        onExpireRef.current();
      }
    }, 100);
    return () => clearInterval(interval);
  }, [seconds]);

  const urgent = remaining <= 3;

  return (
    <div className="flex flex-col items-center gap-1">
      {label && <span className="text-3xs font-semibold uppercase tracking-wider text-ink-faint">{label}</span>}
      <div
        className={`rounded-full border-2 px-4 py-1 font-bignum text-2xl font-black tabular-nums transition-colors duration-200 ${
          urgent
            ? "animate-pulse border-danger-line bg-danger-fill/15 text-danger"
            : "border-accent-line/50 bg-accent-fill/10 text-accent-soft"
        }`}
      >
        {remaining.toFixed(1)}s
      </div>
    </div>
  );
}
