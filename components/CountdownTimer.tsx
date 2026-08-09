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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds]);

  const urgent = remaining <= 3;

  return (
    <div className="flex flex-col items-center gap-1">
      {label && (
        <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">{label}</span>
      )}
      <div
        className={`rounded-full border-2 px-4 py-1 font-mono text-2xl font-black tabular-nums transition-colors duration-200 ${
          urgent
            ? "animate-pulse border-red-500 bg-red-500/15 text-red-400"
            : "border-amber-500/50 bg-amber-500/10 text-amber-300"
        }`}
      >
        {remaining.toFixed(1)}s
      </div>
    </div>
  );
}
