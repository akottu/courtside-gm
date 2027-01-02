"use client";

import { useState } from "react";
import Icon, { EmojiIcon } from "@/components/ui/Icon";
import Coins from "@/components/ui/Coins";
import { modeRules } from "@/domain/modes/modeRules";
import ModeRulesModal from "./ModeRulesModal";
import { KIND_ORDER, modesFor, type ModeInfo, type Opponent } from "@/domain/modes/catalog";
import { useLoadStandingsAhead } from "@/hooks/useModeStandings";
import ModeName from "@/components/kit/ModeName";

/** Step 2 of a new game: the modes this opponent can play, under Solo, Heads up and Group. */
export default function NewGameModeList({
  opponent,
  value,
  onChange,
  lockOf,
  aside,
}: {
  opponent: Opponent;
  value: string;
  onChange: (id: string) => void;
  /** A locked mode's price and whether it's on sale yet (null: open; signed out, never locked). */
  lockOf: (id: string) => { cost: number; forSale: boolean } | null;
  /** Something to show at a tile's right, such as the player's rating in that mode. */
  aside?: (mode: ModeInfo) => React.ReactNode;
}) {
  const modes = modesFor(opponent);
  const ahead = useLoadStandingsAhead();
  return (
    <div className="flex flex-col gap-5">
      {KIND_ORDER.map((group) => {
        const inGroup = modes.filter((m) => m.kind === group.kind);
        if (inGroup.length === 0) return null;
        return (
          <div key={group.kind} role="radiogroup" aria-label={group.name}>
            <p className="mb-2 flex flex-wrap items-baseline gap-x-2">
              <ModeName size="sm" className="text-white">
                {group.name}
              </ModeName>
              <span className="text-xs text-neutral-500">{group.sub[opponent]}</span>
            </p>
            {/* Two columns at every width (Standard spans the top, bigger); a tile is the mode's
                icon, name and rating, and its ⓘ says how it plays. */}
            <div className="grid grid-cols-2 gap-2">
              {inGroup.map((m) => (
                <ModeTile
                  key={m.id}
                  wide={m.id === "standard"}
                  mode={m}
                  on={m.id === value}
                  lock={lockOf(m.id)}
                  pick={() => onChange(m.id)}
                  ahead={ahead}
                  aside={aside?.(m)}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ModeTile({
  wide = false,
  mode,
  on,
  lock,
  pick,
  ahead,
  aside,
}: {
  /** Spans both columns and keeps its one-liner (Standard, at the top of Heads up). */
  wide?: boolean;
  mode: ModeInfo;
  on: boolean;
  /** Locked: its price, and whether it's on sale yet. */
  lock: { cost: number; forSale: boolean } | null;
  pick: () => void;
  ahead: (modeId: string) => void;
  aside?: React.ReactNode;
}) {
  const [info, setInfo] = useState(false);
  const steps = modeRules(mode.id);
  return (
    <div
      className={`relative flex min-w-0 rounded-xl border transition ${wide ? "col-span-2" : ""} ${
        on ? "" : "border-neutral-800 bg-surface hover:border-neutral-600"
      }`}
      style={on ? { borderColor: mode.color, background: `${mode.color}1a` } : undefined}
    >
      <button
        role="radio"
        aria-checked={on}
        onClick={pick}
        // Start loading its standings as the pointer arrives, so they're there on the tap.
        onPointerEnter={() => ahead(mode.id)}
        className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl text-left ${
          wide ? "min-h-[72px] gap-3 px-4 py-3" : "min-h-[52px] py-2 pl-2.5 pr-8"
        }`}
      >
        <EmojiIcon
          emoji={mode.emoji}
          className={`shrink-0 ${wide ? "text-[26px]" : "text-[18px]"}`}
          style={{ color: mode.color }}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-1">
            <ModeName
              size={wide ? "lg" : "xs"}
              kind={mode.kind}
              className={`leading-tight ${wide ? "" : "line-clamp-2"}`}
            >
              {mode.name}
            </ModeName>
            {lock && <Icon name="lock" className="shrink-0 text-[13px] text-neutral-500" aria-label="Locked" />}
          </span>
          {lock?.forSale && (
            <span className="text-2xs text-neutral-400">
              On sale · <Coins amount={lock.cost} className="text-2xs" />
            </span>
          )}
          {wide && <span className="text-xs leading-snug text-neutral-400">{mode.tagline}</span>}
          {/* A small tile's rating sits under its name, so the name has the tile's width. */}
          {!wide && aside != null && <span className="inline-flex items-center gap-1.5 text-sm">{aside}</span>}
        </span>
        {wide && aside != null && (
          <span className="inline-flex shrink-0 items-center gap-1.5 pl-1 text-2xl">{aside}</span>
        )}
      </button>
      {!wide && steps && (
        <button
          type="button"
          onClick={() => setInfo(true)}
          aria-label={`How ${mode.name} plays`}
          className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full text-[14px] text-neutral-500 hover:bg-white/5 hover:text-white"
        >
          <Icon name="info" />
        </button>
      )}
      {info && steps && (
        <ModeRulesModal name={mode.name} tagline={mode.tagline} steps={steps} onClose={() => setInfo(false)} />
      )}
    </div>
  );
}
