"use client";

import Icon from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/Icon";
import type { Opponent } from "@/domain/modes/catalog";
import { OPPONENT_TONE } from "./opponentTone";
import ModeName from "@/components/kit/ModeName";

const OPPONENTS: { id: Opponent; name: string; sub: string; icon: IconName }[] = [
  { id: "solo", name: "Solo", sub: "Runs · daily puzzles", icon: "person" },
  { id: "cpu", name: "The CPU", sub: "Starts now · pick a level", icon: "smart_toy" },
  { id: "friend", name: "A friend", sub: "Invite by name · or a link", icon: "group" },
  { id: "online", name: "Online", sub: "Someone new · rated", icon: "public" },
];

/** Step 1 of a new game: who it's against. */
export default function OpponentPicker({ value, onChange }: { value: Opponent; onChange: (o: Opponent) => void }) {
  return (
    <div role="radiogroup" aria-label="Play against" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {OPPONENTS.map((o) => {
        const on = o.id === value;
        const tone = OPPONENT_TONE[o.id];
        return (
          <button
            key={o.id}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={`flex min-h-[84px] min-w-0 flex-col items-start justify-center gap-1 rounded-2xl border px-3 py-3 text-left transition sm:px-4 ${
              on ? tone.picked : "border-neutral-800 bg-surface hover:border-neutral-600"
            }`}
          >
            <ModeName size="md" className="flex items-center gap-2 text-white">
              <Icon name={o.icon} className={on ? tone.text : "text-neutral-400"} />
              {o.name}
            </ModeName>
            <span className="font-small text-xs leading-snug text-neutral-400">{o.sub}</span>
          </button>
        );
      })}
    </div>
  );
}
