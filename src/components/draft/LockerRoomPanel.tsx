import type { DraftState } from "@/domain/draft/draft";
import { lockerRoomBonuses, lockerRoomGain, type LockerBonus } from "@/domain/modes/lockerRoom";
import type { Player, Roster } from "@/domain/types";

const signed = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}`;

/**
 * Locker Room: what the player up would do for each side's bonuses, and each
 * side's bonuses so far. During the draft it sits under the player; on the
 * results, `final` shows only the two lists.
 */
export default function LockerRoomPanel({
  draft,
  opponent = "CPU",
  final = false,
}: {
  draft: Pick<DraftState, "userRoster" | "cpuRoster" | "category" | "currentPlayer">;
  opponent?: string;
  final?: boolean;
}) {
  const up = final ? null : draft.currentPlayer;
  return (
    <section aria-labelledby="locker-h" className="flex w-full flex-col gap-2">
      <h2 id="locker-h" className="text-2xs font-bold uppercase tracking-[0.14em] text-neutral-400">
        Locker room
      </h2>
      {up && (
        <div className="flex flex-col gap-1 rounded-lg border border-amber-400/40 bg-amber-400/5 px-3 py-2 text-xs">
          <Gain who="you" roster={draft.userRoster} player={up} category={draft.category} />
          <Gain who={opponent} roster={draft.cpuRoster} player={up} category={draft.category} />
        </div>
      )}
      <Side title="Yours" bonuses={lockerRoomBonuses(draft.userRoster, draft.category)} />
      <Side title={`${opponent}'s`} bonuses={lockerRoomBonuses(draft.cpuRoster, draft.category)} />
    </section>
  );
}

function Gain({ who, roster, player, category }: { who: string; roster: Roster; player: Player; category: string }) {
  if (!roster.some((e) => e === null)) return null;
  const { added, change } = lockerRoomGain(roster, player, category);
  const name = player.name.split(" ").slice(-1)[0];
  if (added.length === 0)
    return (
      <p className="text-neutral-400">
        {who === "you" ? "You" : who} + {name}: no bonus
      </p>
    );
  return (
    <p className="text-neutral-200">
      {who === "you" ? "You" : who} + {name}:{" "}
      <span className={`font-mono font-bold ${change >= 0 ? "text-emerald-400" : "text-red-400"}`}>
        {signed(change)}
      </span>{" "}
      <span className="text-neutral-400">({added.map((b) => b.label).join(" · ")})</span>
    </p>
  );
}

function Side({ title, bonuses }: { title: string; bonuses: LockerBonus[] }) {
  const own = bonuses.reduce((sum, b) => sum + (b.againstOpponent ? 0 : b.power), 0);
  return (
    <div className="rounded-lg border border-neutral-800 bg-surface px-3 py-2">
      <p className="flex justify-between text-xs font-semibold text-neutral-300">
        <span>{title}</span>
        <span className={`font-mono font-bold ${own >= 0 ? "text-emerald-400" : "text-red-400"}`}>{signed(own)}</span>
      </p>
      {bonuses.length === 0 ? (
        <p className="text-2xs text-neutral-500">No bonuses yet</p>
      ) : (
        <ul className="mt-1 flex flex-col gap-0.5">
          {bonuses.map((b) => (
            <li key={b.id} className="flex justify-between gap-2 text-2xs text-neutral-400">
              <span className="min-w-0">{b.label}</span>
              <span className={`shrink-0 font-mono ${b.power >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                {b.againstOpponent ? `−${b.power.toFixed(1)} them` : signed(b.power)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
