"use client";

import { EmojiIcon } from "./Icon";
import { createContext, useContext, type ReactNode } from "react";
import { traitDef, type XFactorState } from "@/domain/modes/xfactor";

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
  const tone =
    t.kind === "buff"
      ? "border-success-line/40 bg-success-fill/10 text-success-soft"
      : "border-danger-line/40 bg-danger-fill/10 text-danger-soft";
  return (
    <span
      title={`${t.name} (${t.chance}% each game): ${t.text}`}
      className={`inline-flex max-w-full shrink-0 items-center gap-1 truncate rounded-full border font-badge px-1.5 py-px uppercase tracking-wide text-3xs font-semibold leading-tight ${tone}`}
    >
      <span>
        <EmojiIcon emoji={t.emoji} />
      </span>
      <span className="truncate">
        {t.name} {t.chance}%
      </span>
    </span>
  );
}

/**
 * The trait in full, for the player up for bid: its name and odds on one
 * line, what it does on the line below.
 */
export function TraitNote({ playerId, className = "" }: { playerId: number; className?: string }) {
  const t = useTrait(playerId);
  if (!t) return null;
  const buff = t.kind === "buff";
  return (
    <div
      className={`rounded-lg border-l-2 px-2.5 py-1.5 ${
        buff
          ? "border-success-line-bright/70 bg-success-fill/[0.07]"
          : "border-danger-line-bright/70 bg-danger-fill/[0.07]"
      } ${className}`}
    >
      <p className="flex items-baseline gap-2 text-[13px] leading-snug">
        <span aria-hidden className="shrink-0">
          <EmojiIcon emoji={t.emoji} />
        </span>
        <span className={`min-w-0 font-semibold ${buff ? "text-success-soft" : "text-danger-soft"}`}>{t.name}</span>
        <span className="ml-auto shrink-0 pl-2 text-3xs font-medium text-ink-faint">{t.chance}% chance per game</span>
      </p>
      <p className="mt-0.5 text-[12px] leading-snug text-ink-muted">{t.text}</p>
    </div>
  );
}
