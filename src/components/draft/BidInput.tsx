"use client";

import { trackDraftStarted } from "@/data/track";
import Icon from "@/components/ui/Icon";
import { useEffect, useRef, useState } from "react";
import { playTap, playPass as playPassSound } from "@/components/ui/sounds";
import CountdownTimer from "@/components/ui/CountdownTimer";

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
  // The first bid or pass of a draft counts it as started (src/data/track).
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
  const maxBid = opponentBudget !== undefined ? Math.min(max, opponentBudget + 1) : max;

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
      <div className="w-full rounded-[22px] border border-neutral-800 bg-surface p-6 text-center text-neutral-400">
        {disabledReason ?? "You can't bid right now."}
      </div>
    );
  }

  const numpadBtn =
    "flex items-center justify-center rounded-xl font-money text-xl font-bold transition active:scale-95 select-none";

  return (
    <div className="w-full rounded-[22px] border border-neutral-800 bg-surface p-4 sm:p-[18px]">
      {timed && (
        <div className="mb-3 flex justify-center">
          <CountdownTimer
            seconds={BID_SECONDS}
            label="Time to bid"
            onExpire={() => onSubmitRef.current(amountRef.current)}
          />
        </div>
      )}

      {/* Display */}
      <div className="mb-3 flex items-baseline justify-between">
        <span className="text-sm text-neutral-400">Your bid</span>
        <div className="flex items-baseline gap-0.5">
          <span className="font-money text-4xl font-bold text-brand-400">${amount}</span>
          <span className="h-6 w-0.5 animate-pulse bg-brand-400/60" />
        </div>
      </div>

      {/* The number pad, on every screen: tap or type the amount. */}
      <div className="grid grid-cols-3 gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => tapDigit(String(n))}
            className={`${numpadBtn} h-12 bg-neutral-800 text-white hover:bg-neutral-700 md:h-11`}
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          onClick={tapBackspace}
          className={`${numpadBtn} h-12 bg-neutral-800 text-neutral-400 hover:bg-neutral-700 md:h-11`}
          aria-label="Backspace"
        >
          <Icon name="backspace" className="text-xl" />
        </button>
        <button
          type="button"
          onClick={() => tapDigit("0")}
          className={`${numpadBtn} h-12 bg-neutral-800 text-white hover:bg-neutral-700 md:h-11`}
        >
          0
        </button>
        <button
          type="button"
          onClick={tapMax}
          className={`${numpadBtn} h-12 bg-brand-selected text-base font-extrabold text-brand-400 hover:bg-[#2a1f0a] md:h-11`}
          title={`Bid $${maxBid}, enough to guarantee the win`}
        >
          Max
        </button>
      </div>

      <p className="mt-2.5 text-center text-xs text-neutral-400">
        Budget ${max} · Max guarantees the win
        <span className="hidden md:inline"> · type a number, Enter to bid, P to pass</span>
      </p>

      {/* Action buttons */}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => {
            playPassSound();
            onPass();
          }}
          className="min-h-14 w-1/3 rounded-[14px] font-money border border-neutral-700 text-base font-semibold text-neutral-200 transition hover:border-neutral-500 active:scale-[0.98]"
        >
          Pass
        </button>
        <button
          type="button"
          onClick={() => {
            playTap();
            onSubmit(amount);
          }}
          className="min-h-14 w-2/3 rounded-[14px] font-money bg-brand-500 text-lg font-extrabold text-neutral-950 transition hover:bg-brand-400 active:scale-[0.98]"
        >
          Bid ${amount}
        </button>
      </div>
    </div>
  );
}
