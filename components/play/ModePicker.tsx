"use client";

import { GAME_MODES, type GameModeId } from "@/lib/modes";

/** Custom Game's group option: a Playoff Run with 3-8 human GMs. */
export const PLAYOFF_CHOICE = "playoff-run" as const;
export type ModeChoice = GameModeId | typeof PLAYOFF_CHOICE;

const PLAYOFF = { id: PLAYOFF_CHOICE, name: "Playoff Run", emoji: "🏆", color: "#eab308", tagline: "3–8 GMs · bracket", available: true };

/**
 * The game mode, first thing on Online and Custom Game. Ratings are kept per
 * mode, so this is what a game is rated as. Modes not playable head-to-head
 * yet show as "soon".
 */
export default function ModePicker({
  value,
  onChange,
  includePlayoff = false,
}: {
  value: ModeChoice;
  onChange: (mode: ModeChoice) => void;
  /** Custom Game only: Playoff Run, the group game. */
  includePlayoff?: boolean;
}) {
  const modes = [...GAME_MODES, ...(includePlayoff ? [PLAYOFF] : [])];
  const selected = modes.find((m) => m.id === value);
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-500">Game mode</p>
      <div className="grid grid-cols-3 gap-1.5">
        {modes.map((m) => {
          const on = m.id === value;
          return (
            <button
              key={m.id}
              onClick={() => m.available && onChange(m.id)}
              disabled={!m.available}
              aria-pressed={on}
              className={`flex flex-col items-center rounded-xl border px-1 py-2 text-center transition ${
                !m.available ? "cursor-not-allowed border-neutral-900 opacity-40" : on ? "" : "border-neutral-800 hover:border-neutral-700"
              }`}
              style={on ? { borderColor: m.color, background: `${m.color}1f` } : undefined}
            >
              <span className="text-sm">{m.emoji}</span>
              <span className={`mt-0.5 text-[11px] font-bold leading-tight ${on ? "text-white" : "text-neutral-300"}`}>{m.name}</span>
              {!m.available && <span className="text-[9px] font-semibold uppercase tracking-wider text-neutral-500">soon</span>}
            </button>
          );
        })}
      </div>
      {selected && <p className="mt-1.5 text-center text-[11px] font-medium" style={{ color: selected.color }}>{selected.tagline}</p>}
    </div>
  );
}
