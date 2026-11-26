"use client";

import { EmojiIcon } from "@/components/Icon";
import { ALT_MODE_COLOR, GAME_MODES, type GameModeId } from "@/lib/modes";

/** Custom Game's group modes: a bracket of GMs, or everyone climbing the same CPU ladder. */
export const PLAYOFF_CHOICE = "playoff-run" as const;
export const GAUNTLET_CHOICE = "gauntlet" as const;
export type GroupModeId = typeof PLAYOFF_CHOICE | typeof GAUNTLET_CHOICE;
export type ModeChoice = GameModeId | GroupModeId;

export const isGroupChoice = (m: ModeChoice): m is GroupModeId => m === PLAYOFF_CHOICE || m === GAUNTLET_CHOICE;

const GROUP_MODES = [
  {
    id: PLAYOFF_CHOICE,
    name: "Playoff Run",
    emoji: "🏆",
    color: ALT_MODE_COLOR,
    tagline: "One pool · a bracket · rated by how far you go",
    available: true,
  },
  {
    id: GAUNTLET_CHOICE,
    name: "The Cut",
    emoji: "✂️",
    color: ALT_MODE_COLOR,
    tagline: "Lowest team score is cut each round · last one standing",
    available: true,
  },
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
  const oneVsOne = GAME_MODES as Tile[];
  const groups = includeGroups ? (GROUP_MODES as Tile[]) : [];

  const tile = (m: Tile) => {
    const on = m.id === value;
    return (
      <button
        key={m.id}
        onClick={() => m.available && onChange(m.id)}
        disabled={!m.available}
        aria-pressed={on}
        className={`flex min-h-[104px] flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition ${
          !m.available
            ? "cursor-not-allowed border-neutral-900 opacity-40"
            : on
              ? ""
              : "border-neutral-800 bg-[#121212] hover:border-neutral-600"
        }`}
        style={on ? { borderColor: m.color, background: `${m.color}1a` } : undefined}
      >
        <span className="flex w-full items-center justify-between">
          <EmojiIcon emoji={m.emoji} className="text-2xl" style={{ color: m.color }} />
        </span>
        <span className="text-base font-extrabold text-white">{m.name}</span>
        <span className="text-xs leading-snug text-neutral-400">{m.available ? m.tagline : "Coming soon"}</span>
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {includeGroups && <p className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">1v1</p>}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
        {oneVsOne.map((m) => tile(m))}
      </div>
      {groups.length > 0 && (
        <>
          <p className="mt-1 text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">Group · 2–8 GMs</p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
            {groups.map((m) => tile(m))}
          </div>
        </>
      )}
    </div>
  );
}
