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
  const [amount, setAmount] = useState(0);
  const max = Math.max(0, budget);
  const inputRef = useRef<HTMLInputElement>(null);

  // This component remounts (via a `key` on the player) each time a new
  // player hits the block, so focusing on mount re-focuses every round.
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  // Latest amount/callbacks in refs so the keydown listener (attached once)
  // always acts on current values without needing to re-attach every keystroke.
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
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [disabled]);

  if (disabled) {
    return (
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-6 text-center text-neutral-500">
        {disabledReason ?? "You can't bid right now."}
      </div>
    );
  }

  const clamp = (v: number) => Math.min(max, Math.max(0, Math.round(v)));

  function handleTextInput(raw: string) {
    const digitsOnly = raw.replace(/[^0-9]/g, "").replace(/^0+(?=\d)/, "");
    setAmount(digitsOnly === "" ? 0 : clamp(Number(digitsOnly)));
  }

  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-6">
      {timed && (
        <div className="mb-4 flex justify-center">
          <CountdownTimer seconds={BID_SECONDS} label="Time to bid" onExpire={() => onSubmitRef.current(amountRef.current)} />
        </div>
      )}

      <div className="mb-4 flex items-baseline justify-between">
        <span className="text-sm text-neutral-400">Your bid</span>
        <span className="font-mono text-3xl font-bold text-amber-400">${amount}</span>
      </div>

      <input
        type="range"
        min={0}
        max={max}
        value={amount}
        onChange={(e) => setAmount(clamp(Number(e.target.value)))}
        className="w-full accent-amber-500"
      />

      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setAmount((a) => clamp(a - 1))}
          className="h-10 w-10 rounded-lg border border-neutral-700 text-lg font-bold text-neutral-300 hover:bg-neutral-800"
          aria-label="Decrease bid"
        >
          −
        </button>
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={String(amount)}
          onChange={(e) => handleTextInput(e.target.value)}
          // Guards against an OS key-repeat from the *previous* screen's
          // keyboard shortcut (e.g. holding "3" to place a slot) landing on
          // this freshly-focused input a moment after it mounts.
          onKeyDown={(e) => {
            if (e.repeat) e.preventDefault();
          }}
          className="w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-center font-mono text-lg text-white"
        />
        <button
          type="button"
          onClick={() => setAmount((a) => clamp(a + 1))}
          className="h-10 w-10 rounded-lg border border-neutral-700 text-lg font-bold text-neutral-300 hover:bg-neutral-800"
          aria-label="Increase bid"
        >
          +
        </button>
      </div>

      <p className="mt-2 text-center text-xs text-neutral-500">Max ${max} &middot; $0 = free if uncontested</p>

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={onPass}
          className="w-1/3 rounded-xl border border-neutral-700 bg-neutral-800 py-3 font-bold text-neutral-300 transition hover:bg-neutral-700 active:scale-[0.98]"
        >
          Pass <span className="text-neutral-500">(P)</span>
        </button>
        <button
          type="button"
          onClick={() => onSubmit(amount)}
          className="w-2/3 rounded-xl bg-amber-500 py-3 font-bold text-black transition hover:bg-amber-400 active:scale-[0.98]"
        >
          Lock In Bid <span className="text-black/50">(B)</span>
        </button>
      </div>
    </div>
  );
}
