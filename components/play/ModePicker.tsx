"use client";

import { EmojiIcon } from "@/components/Icon";
import { GAME_MODES, type GameModeId } from "@/lib/modes";

/** Custom Game's group modes: a bracket of GMs, or everyone climbing the same CPU ladder. */
export const PLAYOFF_CHOICE = "playoff-run" as const;
export const GAUNTLET_CHOICE = "gauntlet" as const;
export type GroupModeId = typeof PLAYOFF_CHOICE | typeof GAUNTLET_CHOICE;
export type ModeChoice = GameModeId | GroupModeId;

export const isGroupChoice = (m: ModeChoice): m is GroupModeId => m === PLAYOFF_CHOICE || m === GAUNTLET_CHOICE;

const GROUP_MODES = [
  { id: PLAYOFF_CHOICE, name: "Playoff Run", emoji: "🏆", color: "#eab308", tagline: "Group draft · bracket · rated by how far you go", available: true },
  { id: GAUNTLET_CHOICE, name: "The Cut", emoji: "✂️", color: "#14b8a6", tagline: "Group · lowest team score is cut each round · last one standing", available: true },
];

type Tile = { id: ModeChoice; name: string; emoji: string; color: string; tagline: string; available: boolean };

/**
 * The game mode, first thing on Online and Custom Game: Standard across the
 * top, the alternative modes (group modes last) underneath. Ratings are kept per mode, so this
 * is what a game is rated as.
 */
export default function ModePicker({
  value,
  onChange,
  includeGroups = false,
}: {
  value: ModeChoice;
  onChange: (mode: ModeChoice) => void;
  /** Playoff Run and Gauntlet, the group games. */
  includeGroups?: boolean;
}) {
  const [standard, ...alternatives] = [...GAME_MODES, ...(includeGroups ? GROUP_MODES : [])] as Tile[];
  const selected = [standard, ...alternatives].find((m) => m.id === value);

  const tile = (m: Tile, wide = false) => {
    const on = m.id === value;
    return (
      <button
        key={m.id}
        onClick={() => m.available && onChange(m.id)}
        disabled={!m.available}
        aria-pressed={on}
        className={`flex items-center justify-center rounded-xl border text-center transition ${
          wide ? "w-full gap-2 px-3 py-2.5" : "flex-col px-1 py-2"
        } ${!m.available ? "cursor-not-allowed border-neutral-900 opacity-40" : on ? "" : "border-neutral-800 hover:border-neutral-700"}`}
        style={on ? { borderColor: m.color, background: `${m.color}1f` } : undefined}
      >
        <EmojiIcon emoji={m.emoji} className={wide ? "text-xl" : "text-lg"} style={{ color: m.color }} />
        <span className={`font-bold leading-tight ${wide ? "text-sm" : "mt-0.5 text-[11px]"} ${on ? "text-white" : "text-neutral-300"}`}>{m.name}</span>
        {!m.available && <span className="text-[9px] font-semibold uppercase tracking-wider text-neutral-500">soon</span>}
      </button>
    );
  };

  return (
    <div>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-500">Game mode</p>
      {tile(standard, true)}
      <div className={`mt-1.5 grid gap-1.5 ${alternatives.length === 6 ? "grid-cols-3" : "grid-cols-4"}`}>
        {alternatives.map((m) => tile(m))}
      </div>
      {selected && <p className="mt-1.5 text-center text-[11px] font-medium" style={{ color: selected.color }}>{selected.tagline}</p>}
    </div>
  );
}
