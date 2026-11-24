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

/** "🔥 Hot Hand 30%"; `full` adds what it does. */
export default function TraitChip({ playerId, full = false }: { playerId: number; full?: boolean }) {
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
        {t.name} {t.chance}%{full ? ` · ${t.text}` : ""}
      </span>
    </span>
  );
}
