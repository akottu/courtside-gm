"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { useMemo } from "react";
import FlickerFlame from "@/components/ui/FlickerFlame";
import Modal from "@/components/ui/Modal";
import { CENTURY_POWER } from "@/domain/modes/franchise";
import CenturyPower from "./CenturyPower";

/** Burst pieces: how many, and their fire colors. */
const PIECES = 36;
const COLORS = ["#fde68a", "#fb923c", "#f43f5e", "#e879f9", "#facc15"];

/**
 * The moment a Franchise team first reaches 100 power this month: a burst from the middle of the screen, TRIPLE
 * DIGITS, the power in its fire colors and the prize. Shown once, when the server says the team just
 * joined (markCentury).
 */
export default function CenturyCelebration({
  power,
  coins,
  onClose,
}: {
  power: number;
  coins: number;
  onClose: () => void;
}) {
  // Where each piece flies (fixed for the moment, so a re-render doesn't scatter them again).
  const pieces = useMemo(
    () =>
      Array.from({ length: PIECES }, (_, i) => {
        const angle = (i / PIECES) * Math.PI * 2 + ((i * 37) % 10) / 20;
        const dist = 140 + ((i * 53) % 120);
        return {
          dx: `${Math.round(Math.cos(angle) * dist)}px`,
          dy: `${Math.round(Math.sin(angle) * dist)}px`,
          rot: `${(i * 97) % 360}deg`,
          color: COLORS[i % COLORS.length],
          delay: `${(i % 6) * 40}ms`,
          wide: i % 3 === 0,
        };
      }),
    [],
  );
  return (
    <Modal labelledBy="century-h" onClose={onClose}>
      <div className="relative flex flex-col items-center overflow-visible rounded-3xl border-2 border-orange-400/60 bg-neutral-950 px-6 pb-6 pt-8 text-center">
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/3">
          {pieces.map((p, i) => (
            <span
              key={i}
              className={`absolute block rounded-sm ${p.wide ? "h-1.5 w-3" : "h-2 w-2"}`}
              style={
                {
                  background: p.color,
                  "--dx": p.dx,
                  "--dy": p.dy,
                  "--rot": p.rot,
                  animation: `century-burst 1.4s cubic-bezier(0.15, 0.7, 0.3, 1) ${p.delay} both`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
        <FlickerFlame className="text-5xl" />
        <p
          id="century-h"
          className="mt-1 text-3xl font-title font-black uppercase tracking-wider text-white"
          style={{ animation: "century-pop 600ms ease-out both" }}
        >
          Triple digits
        </p>
        <CenturyPower power={power} className="mt-2 font-power text-6xl font-black" />
        <Eyebrow className="mt-1 text-neutral-400">power</Eyebrow>
        <p className="mt-4 text-sm text-neutral-300">
          Your team hit <strong className="text-white">{CENTURY_POWER}+ power</strong> in the Monthly Franchise. The
          whole league just heard about it.
        </p>
        {coins > 0 && (
          <p className="mt-3 rounded-full bg-amber-500/15 px-4 py-1.5 font-num text-lg font-black text-amber-300">
            +{coins.toLocaleString("en-US")} coins
          </p>
        )}
        <button
          onClick={onClose}
          className="mt-5 h-12 w-full rounded-xl bg-orange-500 font-bold text-black transition hover:bg-orange-400"
        >
          Let&apos;s go
        </button>
      </div>
    </Modal>
  );
}
