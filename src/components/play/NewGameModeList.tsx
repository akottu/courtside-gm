"use client";

import Icon, { EmojiIcon } from "@/components/ui/Icon";
import { KIND_ORDER, modesFor, type ModeInfo, type Opponent } from "@/domain/modes/catalog";
import { useLoadStandingsAhead } from "@/hooks/useModeStandings";

/** Step 2 of a new game: the modes this opponent can play, under Solo, Heads up and Group. */
export default function NewGameModeList({
  opponent,
  value,
  onChange,
  locked,
  aside,
}: {
  opponent: Opponent;
  value: string;
  onChange: (id: string) => void;
  /** Whether a mode is locked for this player (signed out: never). */
  locked: (id: string) => boolean;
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
              <span className="text-sm font-extrabold text-white">{group.name}</span>
              <span className="text-xs text-neutral-500">{group.sub[opponent]}</span>
            </p>
            {/* Side by side, every tile in a group is as tall as the tallest one; Standard spans the top. */}
            <div className="grid gap-2 sm:auto-rows-fr sm:grid-cols-2">
              {inGroup.map((m) => (
                <ModeTile
                  key={m.id}
                  wide={m.id === "standard"}
                  mode={m}
                  on={m.id === value}
                  locked={locked(m.id)}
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
  locked,
  pick,
  ahead,
  aside,
}: {
  /** Spans both columns (Standard, at the top of Heads up). */
  wide?: boolean;
  mode: ModeInfo;
  on: boolean;
  locked: boolean;
  pick: () => void;
  ahead: (modeId: string) => void;
  aside?: React.ReactNode;
}) {
  return (
    <button
      role="radio"
      aria-checked={on}
      onClick={pick}
      // Start loading its standings as the pointer arrives, so they're there on the tap.
      onPointerEnter={() => ahead(mode.id)}
      className={`flex min-h-[64px] min-w-0 items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition ${wide ? "sm:col-span-2" : ""} ${
        on ? "" : "border-neutral-800 bg-surface hover:border-neutral-600"
      }`}
      style={on ? { borderColor: mode.color, background: `${mode.color}1a` } : undefined}
    >
      <EmojiIcon emoji={mode.emoji} className="mt-0.5 shrink-0 text-[20px]" style={{ color: mode.color }} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex items-center gap-1.5 text-[15px] font-extrabold text-white">
          {mode.name}
          {locked && <Icon name="lock" className="text-[15px] text-neutral-500" aria-label="Locked" />}
        </span>
        <span className="text-xs leading-snug text-neutral-400">{mode.tagline}</span>
      </span>
      {aside != null && (
        <span className="ml-auto inline-flex shrink-0 items-center gap-2 self-center pl-1">{aside}</span>
      )}
    </button>
  );
}
