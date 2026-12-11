import CourtFloor, { courtInitials } from "@/components/ui/CourtFloor";
import { splitTier } from "@/domain/progression/cosmeticTiers";
import type { GameRecord } from "@/domain/gameRecord";
import { COURTS } from "@/domain/progression/premiumCosmetics";
import { ROSTER_SIZE } from "@/domain/types";
import HomeCourtBenchChip from "./HomeCourtBenchChip";
import HomeCourtStarter from "./HomeCourtStarter";

/**
 * A GM's court on their profile, with their best team on it (the highest
 * rated lineup they've drafted): the starting five on the court, in their
 * jerseys, and the rest of a Full GM roster on the bench under it. Nothing for
 * a GM with no court.
 */
export default function HomeCourt({
  court,
  name,
  best,
}: {
  court: string | undefined;
  name: string;
  /** The game with their best team, if they've played. */
  best: GameRecord | null;
}) {
  const id = splitTier(court).id;
  const c = id ? COURTS[id] : undefined;
  if (!c) return null;
  const slots = best?.user_roster ?? [];
  const starters = slots.slice(0, ROSTER_SIZE);
  const bench = slots.slice(ROSTER_SIZE);
  return (
    <section>
      <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
        Home court <span className="normal-case tracking-normal text-neutral-500">· {c.label}</span>
      </h2>
      <CourtFloor
        court={court}
        initials={courtInitials(name)}
        // The bench takes this layout too, so only an empty court gets the minimum height.
        className={`flex flex-col gap-1.5 ${starters.length === 0 ? "min-h-[220px]" : ""}`}
        bench={
          bench.length > 0 ? (
            <div className="grid grid-cols-2 gap-1.5">
              {bench.map((slot, i) => (
                <HomeCourtBenchChip key={i} slot={slot} />
              ))}
            </div>
          ) : undefined
        }
      >
        {starters.length > 0 && (
          <p className="mb-1 flex items-baseline justify-between rounded-lg bg-neutral-950/60 px-3 py-1.5 text-2xs font-bold uppercase tracking-widest text-white/80">
            Best team{" "}
            <span className="font-mono text-sm tracking-normal text-white">
              {Number(best!.user_avg_rating).toFixed(1)}
            </span>
          </p>
        )}
        {starters.map((slot, i) => (
          <HomeCourtStarter key={i} slot={slot} />
        ))}
      </CourtFloor>
    </section>
  );
}
