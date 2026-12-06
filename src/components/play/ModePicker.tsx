"use client";

import Icon from "@/components/ui/Icon";
import { modeInfo } from "@/components/home/modeInfo";
import { GROUP_MODE_COLOR, GAME_MODES, type GameModeId } from "@/domain/modes/modes";

/** Custom Game's group modes: a bracket of GMs, or everyone climbing the same CPU ladder. */
export const PLAYOFF_CHOICE = "playoff-run" as const;
export const GAUNTLET_CHOICE = "gauntlet" as const;
export const SEALED_CHOICE = "sealed-list" as const;
export const ROOM_CHOICE = "read-the-room" as const;
export const TAG_CHOICE = "tag-team" as const;
export type GroupModeId =
  | typeof PLAYOFF_CHOICE
  | typeof GAUNTLET_CHOICE
  | typeof SEALED_CHOICE
  | typeof ROOM_CHOICE
  | typeof TAG_CHOICE;
export type ModeChoice = GameModeId | GroupModeId;

/** Playoff Run is played against CPUs only now (its page), so it's no longer a group choice here. */
export const isGroupChoice = (m: ModeChoice): m is GroupModeId =>
  m === GAUNTLET_CHOICE || m === SEALED_CHOICE || m === ROOM_CHOICE || m === TAG_CHOICE;

const GROUP_MODES = [
  {
    id: GAUNTLET_CHOICE,
    name: "The Cut",
    emoji: "✂️",
    color: GROUP_MODE_COLOR,
    tagline: "Lowest team score is cut each round · last one standing",
    available: true,
  },
  {
    id: SEALED_CHOICE,
    name: "Sealed List",
    emoji: "📝",
    color: GROUP_MODE_COLOR,
    tagline: "Everyone hands in a bid on every player · then everyone plays everyone",
    available: true,
  },
  {
    id: ROOM_CHOICE,
    name: "Read the Room",
    emoji: "🎯",
    color: GROUP_MODE_COLOR,
    tagline: "Sealed lists, but the median bid wins · 3–8 GMs",
    available: true,
  },
  {
    id: TAG_CHOICE,
    name: "Tag Team",
    emoji: "🤝",
    color: GROUP_MODE_COLOR,
    tagline: "Two teams of GMs · shared roster and budget · team chat",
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

  // The same chips as the vs CPU page: icon and name, the chosen mode's line underneath.
  const chip = (m: Tile) => {
    const on = m.id === value;
    const info = modeInfo(m.id === GAUNTLET_CHOICE ? "cut" : m.id);
    return (
      <button
        key={m.id}
        onClick={() => m.available && onChange(m.id)}
        disabled={!m.available}
        aria-pressed={on}
        className={`inline-flex min-h-11 min-w-0 items-center gap-2 rounded-xl border px-3.5 text-left text-sm font-semibold transition ${
          !m.available
            ? "cursor-not-allowed border-neutral-900 opacity-40"
            : on
              ? "bg-brand-selected text-white"
              : "border-neutral-800 text-neutral-300 hover:border-neutral-600"
        }`}
        style={on ? { borderColor: info.color } : undefined}
      >
        <Icon name={info.icon} className="shrink-0" style={{ color: info.color }} />{" "}
        <span className="truncate">{m.name}</span>
      </button>
    );
  };
  const chosen = [...oneVsOne, ...groups].find((m) => m.id === value);
  const grid = "grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4";

  return (
    <div className="flex flex-col gap-3">
      {includeGroups && <p className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">1v1</p>}
      <div className={grid}>{oneVsOne.map(chip)}</div>
      {groups.length > 0 && (
        <>
          <p className="mt-1 text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">Group · 2–8 GMs</p>
          <div className={grid}>{groups.map(chip)}</div>
        </>
      )}
      {chosen && <p className="text-sm text-neutral-300">{chosen.tagline}</p>}
    </div>
  );
}
