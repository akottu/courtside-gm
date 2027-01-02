"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { useEffect, useRef, useState } from "react";

/**
 * Counts down to a deadline set by the server. When it reaches zero it calls
 * onExpire once (then again every few seconds if the deadline hasn't moved,
 * in case the first call raced the server's clock). The server decides
 * whether time is really up; this only displays it and nudges.
 */
export default function LiveClock({
  deadline,
  onExpire,
  label = "Shot clock",
  warnAt = 5,
  small = false,
}: {
  deadline: string | null;
  onExpire: () => void;
  label?: string;
  warnAt?: number;
  /** A quieter pill for the day-long async clock. */
  small?: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  const fired = useRef<{ deadline: string | null; at: number }>({ deadline: null, at: 0 });
  const expireRef = useRef(onExpire);
  expireRef.current = onExpire;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);

  const end = deadline ? new Date(deadline).getTime() : null;
  const left = end === null ? null : Math.max(0, end - now);

  useEffect(() => {
    if (end === null || left === null || left > 0) return;
    // Small grace so a client clock that runs a bit fast doesn't jump the gun.
    if (now - end < 600) return;
    const f = fired.current;
    if (f.deadline === deadline && now - f.at < 4000) return;
    fired.current = { deadline, at: now };
    expireRef.current();
  }, [left, now, end, deadline]);

  if (left === null) return null;
  const secs = left / 1000;
  const text =
    secs >= 48 * 3600
      ? `${Math.floor(secs / 86400)}d ${Math.floor((secs % 86400) / 3600)}h`
      : secs >= 3600
        ? `${Math.floor(secs / 3600)}h ${String(Math.floor((secs % 3600) / 60)).padStart(2, "0")}m`
        : secs >= 60
          ? `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, "0")}`
          : `${secs.toFixed(1)}s`;
  const warn = secs <= warnAt;

  return (
    <div className="flex flex-col items-center">
      <Eyebrow as="span" size="sm" className="text-ink-faint">
        {label}
      </Eyebrow>
      <span
        className={`mt-1 rounded-full border font-num font-bold ${small ? "px-3 py-0.5 text-sm" : "px-4 py-1 text-xl"} ${
          warn
            ? "animate-pulse border-danger-line/60 bg-danger-fill/10 text-danger-soft"
            : "border-accent-line/50 bg-accent-fill/10 text-accent-soft"
        }`}
      >
        {left === 0 ? "Time!" : text}
      </span>
    </div>
  );
}
