import Eyebrow from "@/components/kit/Eyebrow";
import type { DraftState } from "@/domain/draft/draft";
import { lockerRoomGain } from "@/domain/modes/lockerRoom";
import type { Player, Roster } from "@/domain/types";
import { surname } from "@/domain/players/names";

const signed = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}`;

/**
 * Locker Room: what the player up would do for each side's bonuses. The
 * bonuses a roster already has show as lines on its players' cards, next to
 * out of position and chemistry (lockerRoomSeatAdjustments).
 */
export default function LockerRoomPanel({
  draft,
  opponent = "CPU",
}: {
  draft: Pick<DraftState, "userRoster" | "cpuRoster" | "category" | "currentPlayer">;
  opponent?: string;
}) {
  const up = draft.currentPlayer;
  if (!up) return null;
  return (
    <section aria-labelledby="locker-h" className="flex w-full flex-col gap-1.5">
      <Eyebrow as="h2" size="sm" className="text-neutral-400" id="locker-h">
        Locker room
      </Eyebrow>
      <div className="flex flex-col gap-1 rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2 text-xs">
        <Gain who="you" roster={draft.userRoster} player={up} category={draft.category} />
        <Gain who={opponent} roster={draft.cpuRoster} player={up} category={draft.category} />
      </div>
    </section>
  );
}

function Gain({ who, roster, player, category }: { who: string; roster: Roster; player: Player; category: string }) {
  if (!roster.some((e) => e === null)) return null;
  const { added, change } = lockerRoomGain(roster, player, category);
  const name = surname(player.name);
  if (added.length === 0)
    return (
      <p className="text-neutral-400">
        {who === "you" ? "You" : who} + {name}: no bonus
      </p>
    );
  return (
    <p className="text-neutral-200">
      {who === "you" ? "You" : who} + {name}:{" "}
      <span className={`font-num font-bold ${change >= 0 ? "text-emerald-400" : "text-red-400"}`}>
        {signed(change)}
      </span>{" "}
      <span className="text-neutral-400">({added.map((b) => b.label).join(" · ")})</span>
    </p>
  );
}
