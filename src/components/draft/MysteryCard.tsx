"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon from "@/components/ui/Icon";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import { HINT_COSTS, HINT_TYPES, type HintType, type RevealedHints } from "@/domain/modes/mystery";

/**
 * The hidden player up for bid in Mystery: only what your hints revealed.
 * Used by the solo mode and head-to-head matches.
 */
export default function MysteryCard({ revealed }: { revealed: RevealedHints }) {
  const none = Object.keys(revealed).length === 0;
  return (
    <div className="w-full max-w-md rounded-2xl border-2 border-amber-400/40 bg-gradient-to-b from-amber-400/5 to-neutral-950 p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-neutral-900">
          {revealed.team ? (
            <PlayerSilhouette
              teams={[revealed.team]}
              number={revealed.number ?? 0}
              name="?"
              className="h-16 w-16 opacity-60"
            />
          ) : (
            <Icon name="help" className="text-2xl text-amber-300" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold leading-tight text-amber-300">Mystery Player</h3>
          <div className="mt-1 flex flex-wrap gap-1">
            {revealed.position && <Chip>{revealed.position}</Chip>}
            {revealed.era && <Chip>{revealed.era}</Chip>}
            {revealed.team && <Chip>{revealed.team}</Chip>}
            {revealed.tier && revealed.rating === undefined && <Chip>{revealed.tier} tier</Chip>}
            {none && <span className="text-xs text-neutral-600">No hints yet — buy some below.</span>}
          </div>
        </div>
        <span
          className="shrink-0 font-rating text-2xl font-extrabold"
          style={{ color: revealed.tierColor ?? "#525252" }}
        >
          {revealed.rating ?? "??"}
        </span>
      </div>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-3xs font-medium text-amber-300">
      {children}
    </span>
  );
}

/** The five hint buttons under the card. */
export function HintShop({
  bought,
  budget,
  spent,
  disabled = false,
  onBuy,
}: {
  bought: Record<HintType, boolean>;
  budget: number;
  /** Total spent on hints this draft, for the label. */
  spent?: number;
  disabled?: boolean;
  onBuy: (hint: HintType) => void;
}) {
  return (
    <div className="w-full">
      <Eyebrow size="xs" className="mb-1.5 text-center text-neutral-500">
        Buy hints{spent !== undefined ? ` · spent $${spent}` : ""}
      </Eyebrow>
      <div className="grid grid-cols-5 gap-1.5">
        {HINT_TYPES.map((hint) => {
          const cost = HINT_COSTS[hint];
          const has = bought[hint];
          const cant = disabled || budget < cost;
          return (
            <button
              key={hint}
              onClick={() => onBuy(hint)}
              disabled={has || cant}
              className={`flex flex-col items-center rounded-lg border px-1 py-2 text-center transition ${
                has
                  ? "border-amber-400/40 bg-amber-400/10 text-amber-400"
                  : cant
                    ? "border-neutral-900 text-neutral-600 opacity-30"
                    : "border-neutral-700 text-neutral-400 hover:border-amber-400 hover:text-amber-300"
              }`}
            >
              <span className="text-3xs font-bold capitalize">{hint}</span>
              <span className="font-money text-4xs text-neutral-600">{has ? <Icon name="check" /> : `$${cost}`}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
