"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import CourtFloor from "@/components/ui/CourtFloor";
import { courtSpots, seatScale } from "@/domain/progression/bestLineups";
import { kitKey } from "@/domain/progression/practiceKits";

/** Measures before paint in the browser (no flash of overlapping cards); a plain effect on the server, where it can't. */
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A card's size with what hangs off its edges (the position and price in its top corners, the star on its top edge,
 * the net under it), unscaled: the box they all fit in, so neighbours' chips don't overlap either. Only the
 * absolutely placed pieces stick out; a fixed one (the zoomed card) isn't part of it.
 */
function cardExtent(card: HTMLElement): { width: number; height: number } {
  const box = card.getBoundingClientRect();
  if (!card.offsetWidth || !box.width) return { width: card.offsetWidth, height: card.offsetHeight };
  // The scale the card is drawn at now (its offset size ignores the transform), to undo it.
  const k = box.width / card.offsetWidth;
  let [left, top, right, bottom] = [box.left, box.top, box.right, box.bottom];
  for (const piece of Array.from(card.querySelectorAll<HTMLElement>("*"))) {
    const r = piece.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(piece).position !== "absolute") continue;
    [left, top, right, bottom] = [
      Math.min(left, r.left),
      Math.min(top, r.top),
      Math.max(right, r.right),
      Math.max(bottom, r.bottom),
    ];
  }
  return { width: (right - left) / k, height: (bottom - top) / k };
}

/** The court a GM with none of their own plays on: the practice gym's plain maple. */
const GYM = kitKey("fog");

/**
 * A lineup standing on the court: each starter's card (SeatCard) at his spot (the point guard at the top of the
 * arc, the wings on the wings, the bigs either side of the rim: courtSpots), anyone past the starters on the bench
 * under it. `labels` are the starters' positions, in seat order. On a court too small for the cards (the Franchise
 * roster beside its bench), every card shrinks by the same amount until none overlap (seatScale).
 */
export default function SeatCourt({
  court,
  labels,
  seats,
  bench,
  below,
  floorClass,
}: {
  court: string | undefined;
  labels: readonly string[];
  /** The starters' cards, in seat order. */
  seats: ReactNode[];
  /** Rows on the bench (Full GM's 6th man on). */
  bench?: ReactNode;
  /** Under the court, off the bench (Package Deal's sixth, who'd be cut). */
  below?: ReactNode;
  /** The floor's height in place of the half court (CourtFloor): the cards shrink to fit it. */
  floorClass?: string;
}) {
  const key = labels.join(",");
  const spots = useMemo(() => courtSpots(key.split(",")), [key]);
  const floor = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useBeforePaint(() => {
    const el = floor.current;
    if (!el) return;
    // Sizes before any scaling (offsetWidth ignores transforms), so the fit doesn't feed back on itself.
    const fit = () => {
      const cards = Array.from(el.children)
        .map((c) => c.firstElementChild as HTMLElement | null)
        .filter(Boolean);
      const sizes = cards.map((c) => cardExtent(c!));
      const card = {
        width: Math.max(0, ...sizes.map((c) => c.width)),
        height: Math.max(0, ...sizes.map((c) => c.height)),
      };
      setScale(Math.min(1, seatScale(spots, { width: el.clientWidth, height: el.clientHeight }, card)));
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    Array.from(el.children).forEach((c) => c.firstElementChild && watch.observe(c.firstElementChild));
    return () => watch.disconnect();
  }, [spots, seats.length]);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <CourtFloor court={court ?? GYM} className="relative !self-stretch" bench={bench} floorClass={floorClass}>
        <div ref={floor} className="absolute inset-0">
          {seats.map((seat, i) => (
            <div
              key={i}
              className="absolute"
              style={{
                left: `${spots[i].x}%`,
                top: `${spots[i].y}%`,
                transform: `translate(-50%, -50%) scale(${scale})`,
              }}
            >
              {seat}
            </div>
          ))}
        </div>
      </CourtFloor>
      {below}
    </div>
  );
}
