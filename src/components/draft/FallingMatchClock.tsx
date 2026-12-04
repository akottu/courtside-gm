"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FALLING_COUNTDOWN,
  fallingCountAt,
  fallingOpenPrice,
  fallingPriceAt,
  fallingRoundMs,
} from "@/domain/modes/fallingPrice";

/**
 * Falling Price head-to-head: the price on the server's clock for the player
 * up (worked out from when his round ends), and the Grab button. The server
 * decides the price a grab pays and who was first; this only shows the clock.
 */
export default function FallingMatchClock({
  deadline,
  myBudget,
  theirBudget,
  disabled,
  onGrab,
  onExpire,
}: {
  deadline: string;
  myBudget: number;
  theirBudget: number;
  disabled: boolean;
  onGrab: () => void;
  onExpire: () => void;
}) {
  const start = fallingOpenPrice(myBudget, theirBudget);
  const ends = new Date(deadline).getTime();
  const upSince = ends - fallingRoundMs(start);
  const [now, setNow] = useState(() => Date.now());
  const expired = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (now >= ends && !expired.current) {
      expired.current = true;
      onExpire();
    }
  }, [now, ends, onExpire]);

  const elapsed = now - upSince;
  const price = fallingPriceAt(elapsed, start);
  const count = fallingCountAt(elapsed);
  const canGrab = !disabled && price <= myBudget && now < ends;
  const grab = useCallback(() => {
    if (canGrab) onGrab();
  }, [canGrab, onGrab]);

  // Space or Enter grabs.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        grab();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [grab]);

  return (
    <div className="flex w-full flex-col gap-3 rounded-2xl border border-neutral-800 bg-neutral-900 p-4">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-neutral-400">{count === null || count > 0 ? "Opens at" : "Price now"}</span>
        <span className="font-mono text-5xl font-extrabold text-brand-400" aria-live="polite">
          ${price}
        </span>
      </div>
      {count !== null && count > 0 && (
        <div className="flex items-center justify-center gap-3" aria-live="assertive">
          {Array.from({ length: FALLING_COUNTDOWN }, (_, i) => FALLING_COUNTDOWN - i).map((n) => (
            <span
              key={n}
              className={`flex h-11 w-11 items-center justify-center rounded-full border-2 font-mono text-xl font-extrabold transition ${
                n === count
                  ? "scale-110 border-amber-400 bg-amber-400/15 text-white"
                  : n > count
                    ? "border-neutral-800 text-neutral-700"
                    : "border-neutral-700 text-neutral-500"
              }`}
            >
              {n}
            </span>
          ))}
        </div>
      )}
      <div className="h-2 overflow-hidden rounded-full bg-neutral-800" aria-hidden>
        <div
          className="h-full rounded-full bg-amber-400 transition-all duration-700 ease-linear"
          style={{ width: `${start > 0 ? (price / start) * 100 : 0}%` }}
        />
      </div>
      <button
        onClick={grab}
        disabled={!canGrab}
        className="min-h-14 rounded-[14px] bg-brand-500 text-lg font-extrabold text-neutral-950 transition hover:bg-brand-400 active:scale-[0.98] disabled:opacity-40"
      >
        {price > myBudget ? `You have $${myBudget}: wait for it` : `Grab him for $${price}`}
      </button>
      <p className="text-center text-xs text-neutral-500">
        First to grab gets him at the price on the clock · Space to grab · nobody by $0 sends him back
      </p>
    </div>
  );
}
