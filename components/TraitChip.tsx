"use client";

import { createContext, useContext, type ReactNode } from "react";
import { traitDef, type XFactorState } from "@/lib/xfactor";

/**
 * X-Factor traits on player cards and roster slots. Screens with X-Factor
 * on wrap themselves in <XFactorProvider>; everywhere else the chips don't
 * render, so cards look as they always have.
 */
const XFactorContext = createContext<XFactorState | null>(null);

export function XFactorProvider({ value, children }: { value: XFactorState | null | undefined; children: ReactNode }) {
  return <XFactorContext.Provider value={value ?? null}>{children}</XFactorContext.Provider>;
}

export function useTrait(playerId: number) {
  const xf = useContext(XFactorContext);
  const t = xf?.traits[playerId];
  const def = t ? traitDef(t.id) : undefined;
  return t && def ? { ...def, chance: t.chance } : null;
}

/** "🔥 Hot Hand 30%", for tight spots (roster slots, list rows); hover for what it does. */
export default function TraitChip({ playerId }: { playerId: number }) {
  const t = useTrait(playerId);
  if (!t) return null;
  const tone = t.kind === "buff" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-red-500/40 bg-red-500/10 text-red-300";
  return (
    <span
      title={`${t.name} (${t.chance}% each game): ${t.text}`}
      className={`inline-flex max-w-full shrink-0 items-center gap-1 truncate rounded-full border px-1.5 py-px text-[10px] font-semibold leading-tight ${tone}`}
    >
      <span>{t.emoji}</span>
      <span className="truncate">
        {t.name} {t.chance}%
      </span>
    </span>
  );
}

/**
 * The trait in full, for the player up for bid: what it's called, what it
 * does and how often, on one line that wraps instead of cutting off.
 */
export function TraitNote({ playerId, className = "" }: { playerId: number; className?: string }) {
  const t = useTrait(playerId);
  if (!t) return null;
  const buff = t.kind === "buff";
  return (
    <div
      className={`flex items-baseline gap-2 rounded-lg border-l-2 px-2.5 py-1.5 text-[12px] leading-snug ${
        buff ? "border-emerald-400/70 bg-emerald-500/[0.07]" : "border-red-400/70 bg-red-500/[0.07]"
      } ${className}`}
    >
      <span aria-hidden className="shrink-0">{t.emoji}</span>
      <p className="min-w-0 flex-1">
        <span className={`font-semibold ${buff ? "text-emerald-300" : "text-red-300"}`}>{t.name}</span>
        <span className="text-neutral-400"> · {t.text}</span>
      </p>
      <span className="shrink-0 text-[10px] font-medium text-neutral-500">{t.chance}% a game</span>
    </div>
  );
}
