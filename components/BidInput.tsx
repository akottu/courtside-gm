"use client";

import { trackDraftStarted } from "@/lib/track";
import Icon from "@/components/Icon";
import { useEffect, useRef, useState } from "react";
import { playTap, playPass as playPassSound } from "@/lib/sounds";
import CountdownTimer from "./CountdownTimer";

interface BidInputProps {
  budget: number;
  /** Opponent's remaining budget — MAX bids opponent budget + 1 to guarantee the win. */
  opponentBudget?: number;
  disabled?: boolean;
  disabledReason?: string;
  onSubmit: (amount: number) => void;
  onPass: () => void;
  /** The CPU game's shot clock. Off for head-to-head, where turns have no time limit. */
  timed?: boolean;
}

const BID_SECONDS = 10;

export default function BidInput({
  budget,
  opponentBudget,
  disabled = false,
  disabledReason,
  onSubmit: onSubmitProp,
  onPass: onPassProp,
  timed = true,
}: BidInputProps) {
  // The first bid or pass of a draft counts it as started (lib/track).
  const onSubmit = (amount: number) => {
    trackDraftStarted();
    onSubmitProp(amount);
  };
  const onPass = () => {
    trackDraftStarted();
    onPassProp();
  };
  const [digits, setDigits] = useState("");
  const max = Math.max(0, budget);
  const amount = digits === "" ? 0 : Math.min(max, Number(digits));

  // MAX = opponent budget + 1 (to guarantee outbidding), capped at our budget.
  // Falls back to full budget if opponent budget isn't known (PvP).
  const maxBid = opponentBudget !== undefined
    ? Math.min(max, opponentBudget + 1)
    : max;

  // Latest values in refs for keyboard listener
  const amountRef = useRef(amount);
  amountRef.current = amount;
  const onSubmitRef = useRef(onSubmit);
  onSubmitRef.current = onSubmit;
  const onPassRef = useRef(onPass);
  onPassRef.current = onPass;
  const maxBidRef = useRef(maxBid);
  maxBidRef.current = maxBid;

  function tapDigit(d: string) {
    playTap();
    setDigits((prev) => {
      const next = prev + d;
      const num = Number(next);
      if (num > max) return prev;
      return String(num);
    });
  }

  function tapBackspace() {
    playTap();
    setDigits((prev) => prev.slice(0, -1));
  }

  function tapMax() {
    playTap();
    setDigits(String(maxBidRef.current));
  }

  // Stable refs for tap functions so the keyboard listener doesn't go stale
  const tapDigitRef = useRef(tapDigit);
  tapDigitRef.current = tapDigit;
  const tapBackspaceRef = useRef(tapBackspace);
  tapBackspaceRef.current = tapBackspace;
  const tapMaxRef = useRef(tapMax);
  tapMaxRef.current = tapMax;

  useEffect(() => {
    if (disabled) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.repeat) return;
      // Don't capture keys when user is typing in chat or any other input
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement)?.isContentEditable) return;
      const key = e.key.toLowerCase();
      if (key === "p") {
        e.preventDefault();
        onPassRef.current();
      } else if (key === "b" || key === "enter") {
        e.preventDefault();
        onSubmitRef.current(amountRef.current);
      } else if (key === "m") {
        e.preventDefault();
        tapMaxRef.current();
      } else if (key >= "0" && key <= "9") {
        e.preventDefault();
        tapDigitRef.current(key);
      } else if (key === "backspace") {
        e.preventDefault();
        tapBackspaceRef.current();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [disabled]);

  if (disabled) {
    return (
      <div className="w-full rounded-[22px] border border-neutral-800 bg-[#121212] p-6 text-center text-neutral-400">
        {disabledReason ?? "You can't bid right now."}
      </div>
    );
  }

  const numpadBtn =
    "flex items-center justify-center rounded-xl text-xl font-bold transition active:scale-95 select-none";

  return (
    <div className="w-full rounded-[22px] border border-neutral-800 bg-[#121212] p-4 sm:p-[18px]">
      {timed && (
        <div className="mb-3 flex justify-center">
          <CountdownTimer seconds={BID_SECONDS} label="Time to bid" onExpire={() => onSubmitRef.current(amountRef.current)} />
        </div>
      )}

      {/* Display */}
      <div className="mb-3 flex items-baseline justify-between">
        <span className="text-sm text-neutral-400">Your bid</span>
        <div className="flex items-baseline gap-0.5">
          <span className="font-mono text-4xl font-bold text-amber-400">${amount}</span>
          <span className="h-6 w-0.5 animate-pulse bg-amber-400/60" />
        </div>
      </div>

      {/* Slider with +/- */}
      <div className="mb-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setDigits((prev) => { const v = Math.max(0, (prev === "" ? 0 : Number(prev)) - 1); return v === 0 ? "" : String(v); })}
          className="h-11 w-11 shrink-0 rounded-xl border border-neutral-700 text-lg font-bold text-neutral-200 hover:bg-neutral-800 active:scale-95"
          aria-label="Decrease bid"
        >
          −
        </button>
        <input
          type="range"
          min={0}
          max={max}
          value={amount}
          onChange={(e) => {
            const v = Math.min(max, Math.max(0, Math.round(Number(e.target.value))));
            setDigits(v === 0 ? "" : String(v));
          }}
          className="w-full accent-amber-500"
        />
        <button
          type="button"
          onClick={() => setDigits((prev) => { const v = Math.min(max, (prev === "" ? 0 : Number(prev)) + 1); return String(v); })}
          className="h-11 w-11 shrink-0 rounded-xl border border-neutral-700 text-lg font-bold text-neutral-200 hover:bg-neutral-800 active:scale-95"
          aria-label="Increase bid"
        >
          +
        </button>
      </div>

      {/* Desktop: quick amounts (type a number for anything else) */}
      <div className="hidden grid-cols-4 gap-2 md:grid">
        {[1, 3, 5].map((n) => (
          <button
            key={n}
            type="button"
            disabled={n > max}
            onClick={() => {
              playTap();
              setDigits(String(Math.min(n, max)));
            }}
            className="min-h-11 rounded-xl border border-neutral-700 font-mono text-sm font-bold text-neutral-100 transition hover:border-neutral-500 disabled:opacity-30"
          >
            ${n}
          </button>
        ))}
        <button
          type="button"
          onClick={tapMax}
          title={`Bid $${maxBid} to guarantee the win`}
          className="min-h-11 rounded-xl border border-amber-700 font-mono text-sm font-bold text-amber-400 transition hover:border-amber-500"
        >
          Max ${maxBid}
        </button>
      </div>

      {/* Phones: the number pad */}
      <div className="grid grid-cols-3 gap-1.5 md:hidden">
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
          <Icon name="backspace" className="text-xl" />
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
          onClick={tapMax}
          className={`${numpadBtn} h-12 bg-[#1f1708] text-sm font-extrabold text-amber-400 hover:bg-[#2a1f0a]`}
          title={`Bid $${maxBid} to guarantee the win`}
        >
          Max ${maxBid}
        </button>
      </div>

      <p className="mt-2.5 text-center text-xs text-neutral-400">
        Budget ${max} · Max ${maxBid} guarantees the win<span className="hidden md:inline"> · type a number, Enter to bid, P to pass</span>
      </p>

      {/* Action buttons */}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => { playPassSound(); onPass(); }}
          className="min-h-14 w-1/3 rounded-[14px] border border-neutral-700 text-base font-semibold text-neutral-200 transition hover:border-neutral-500 active:scale-[0.98]"
        >
          Pass
        </button>
        <button
          type="button"
          onClick={() => { playTap(); onSubmit(amount); }}
          className="min-h-14 w-2/3 rounded-[14px] bg-amber-500 text-lg font-extrabold text-neutral-950 transition hover:bg-amber-400 active:scale-[0.98]"
        >
          Bid ${amount}
        </button>
      </div>
    </div>
  );
}
