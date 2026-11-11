"use client";

import { useEffect, useRef, useState } from "react";
import CountdownTimer from "./CountdownTimer";

interface BidInputProps {
  budget: number;
  disabled?: boolean;
  disabledReason?: string;
  onSubmit: (amount: number) => void;
  onPass: () => void;
  /** The CPU game's shot clock. Off for head-to-head, where turns have no time limit. */
  timed?: boolean;
}

const BID_SECONDS = 10;

export default function BidInput({ budget, disabled = false, disabledReason, onSubmit, onPass, timed = true }: BidInputProps) {
  const [digits, setDigits] = useState("");
  const max = Math.max(0, budget);
  const amount = digits === "" ? 0 : Math.min(max, Number(digits));

  // Latest values in refs for keyboard listener
  const amountRef = useRef(amount);
  amountRef.current = amount;
  const onSubmitRef = useRef(onSubmit);
  onSubmitRef.current = onSubmit;
  const onPassRef = useRef(onPass);
  onPassRef.current = onPass;

  useEffect(() => {
    if (disabled) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "p") {
        e.preventDefault();
        onPassRef.current();
      } else if (key === "b" || key === "enter") {
        e.preventDefault();
        onSubmitRef.current(amountRef.current);
      } else if (key >= "0" && key <= "9") {
        e.preventDefault();
        tapDigit(key);
      } else if (key === "backspace") {
        e.preventDefault();
        tapBackspace();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled]);

  if (disabled) {
    return (
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-6 text-center text-neutral-500">
        {disabledReason ?? "You can't bid right now."}
      </div>
    );
  }

  function tapDigit(d: string) {
    setDigits((prev) => {
      const next = prev + d;
      const num = Number(next);
      if (num > max) return prev; // don't let them exceed budget
      return String(num); // strips leading zeros
    });
  }

  function tapBackspace() {
    setDigits((prev) => prev.slice(0, -1));
  }

  const numpadBtn =
    "flex items-center justify-center rounded-xl text-xl font-bold transition active:scale-95 select-none";

  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5">
      {timed && (
        <div className="mb-3 flex justify-center">
          <CountdownTimer seconds={BID_SECONDS} label="Time to bid" onExpire={() => onSubmitRef.current(amountRef.current)} />
        </div>
      )}

      {/* Display */}
      <div className="mb-3 flex items-baseline justify-between">
        <span className="text-sm text-neutral-400">Your bid</span>
        <div className="flex items-baseline gap-0.5">
          <span className="font-mono text-3xl font-bold text-amber-400">${amount}</span>
          <span className="h-6 w-0.5 animate-pulse bg-amber-400/60" />
        </div>
      </div>

      {/* Slider */}
      <input
        type="range"
        min={0}
        max={max}
        value={amount}
        onChange={(e) => {
          const v = Math.min(max, Math.max(0, Math.round(Number(e.target.value))));
          setDigits(v === 0 ? "" : String(v));
        }}
        className="mb-3 w-full accent-amber-500"
      />

      {/* In-game number pad */}
      <div className="grid grid-cols-3 gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => tapDigit(String(n))}
            className={`${numpadBtn} h-12 bg-neutral-800 text-white hover:bg-neutral-700`}
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          onClick={tapBackspace}
          className={`${numpadBtn} h-12 bg-neutral-800 text-neutral-400 hover:bg-neutral-700`}
          aria-label="Backspace"
        >
          ⌫
        </button>
        <button
          type="button"
          onClick={() => tapDigit("0")}
          className={`${numpadBtn} h-12 bg-neutral-800 text-white hover:bg-neutral-700`}
        >
          0
        </button>
        <button
          type="button"
          onClick={() => setDigits(String(max))}
          className={`${numpadBtn} h-12 bg-neutral-800 text-xs font-semibold text-amber-400 hover:bg-neutral-700`}
        >
          MAX
        </button>
      </div>

      <p className="mt-2 text-center text-xs text-neutral-500">Max ${max} · $0 = free if uncontested</p>

      {/* Action buttons */}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={onPass}
          className="w-1/3 rounded-xl border border-neutral-700 bg-neutral-800 py-3 font-bold text-neutral-300 transition hover:bg-neutral-700 active:scale-[0.98]"
        >
          Pass
        </button>
        <button
          type="button"
          onClick={() => onSubmit(amount)}
          className="w-2/3 rounded-xl bg-amber-500 py-3 font-bold text-black transition hover:bg-amber-400 active:scale-[0.98]"
        >
          Bid ${amount}
        </button>
      </div>
    </div>
  );
}
