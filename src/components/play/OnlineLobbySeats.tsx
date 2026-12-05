"use client";

import { useOnlineLobby } from "@/hooks/useOnline";
import type { GroupLobbyMode } from "@/domain/modes/modes";
import { ONLINE_LIST_HOURS } from "@/domain/pvp/groupDraft";
import { hoursLabel, ONLINE_GAUNTLET_ROUND_HOURS, roundHoursLabel } from "@/domain/pvp/groupGauntlet";

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** A group mode's open lobby: its seats filling up, and when it starts. */
export default function OnlineLobbySeats({ mode }: { mode: GroupLobbyMode }) {
  const { lobby, size, joined } = useOnlineLobby(mode);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-neutral-400">
          {lobby?.member ? "You're in the open lobby" : "Open lobby"}
        </span>
        <span className="font-mono text-sm font-bold text-teal-300">
          {lobby ? joined : "–"}/{size}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5" role="img" aria-label={`${joined} of ${size} seats taken`}>
        {Array.from({ length: size }, (_, i) => (
          <span
            key={i}
            className={`h-6 w-6 rounded-full border-2 ${i < joined ? "border-teal-400 bg-teal-900" : "border-dashed border-neutral-700"}`}
          />
        ))}
      </div>
      <p className="text-[13px] text-neutral-400">
        {mode === "gauntlet"
          ? `${cap(roundHoursLabel(ONLINE_GAUNTLET_ROUND_HOURS))} per round · a random pool each round · starts the moment it fills`
          : mode === "tag-team"
            ? `One player at a time · team chat · starts the moment ${size} GMs are in`
            : `${cap(hoursLabel(ONLINE_LIST_HOURS))} to send your list · rated by where you finish · starts the moment it fills`}
      </p>
    </div>
  );
}
