"use client";

import { useEffect, useState } from "react";
import type { Side } from "@/domain/types";

interface CoinFlipAnimationProps {
  winner: Side;
}

const SPIN_MS = 1600;

export default function CoinFlipAnimation({ winner }: CoinFlipAnimationProps) {
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setLanded(true), SPIN_MS);
    return () => clearTimeout(t);
  }, []);

  // "YOUR TEAM" is the front face; landing on the back face (extra 180deg)
  // reveals "CPU". A few extra full spins make the stop feel earned.
  const landRotation = winner === "user" ? 1800 : 1980;

  return (
    <div className="flex flex-col items-center gap-3 py-2">
      <div className="[perspective:800px]">
        <div
          className={`relative h-24 w-24 [transform-style:preserve-3d] ${
            landed ? "transition-transform duration-[900ms] ease-out" : "animate-coin-spin"
          }`}
          style={landed ? { transform: `rotateY(${landRotation}deg)` } : undefined}
        >
          <div className="absolute inset-0 flex [backface-visibility:hidden] items-center justify-center rounded-full border-4 border-amber-300 bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 text-center text-[11px] font-black leading-tight text-black shadow-[0_0_25px_-4px_rgba(251,191,36,0.8)]">
            YOUR
            <br />
            TEAM
          </div>
          <div
            className="absolute inset-0 flex [backface-visibility:hidden] items-center justify-center rounded-full border-4 border-sky-300 bg-gradient-to-br from-sky-200 via-sky-400 to-sky-600 text-center text-xs font-black text-black shadow-[0_0_25px_-4px_rgba(56,189,248,0.8)]"
            style={{ transform: "rotateY(180deg)" }}
          >
            CPU
          </div>
        </div>
      </div>
      <p
        className={`text-sm font-bold ${landed ? (winner === "user" ? "text-amber-400" : "text-sky-400") : "text-neutral-400"}`}
      >
        {landed ? (winner === "user" ? "You win the coin flip!" : "CPU wins the coin flip!") : "Flipping for it…"}
      </p>
    </div>
  );
}
