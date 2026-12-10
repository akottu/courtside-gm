import CourtFloor, { courtInitials } from "@/components/ui/CourtFloor";
import { splitTier } from "@/domain/progression/cosmeticTiers";
import type { GameRecord } from "@/domain/gameRecord";
import { COURTS } from "@/domain/progression/premiumCosmetics";

/**
 * A GM's court on their profile, with their best team on it (the highest
 * rated lineup they've drafted). Nothing for a GM with no court.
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
  return (
    <section>
      <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
        Home court <span className="normal-case tracking-normal text-neutral-500">· {c.label}</span>
      </h2>
      <CourtFloor court={court} initials={courtInitials(name)} className="flex min-h-[220px] flex-col gap-1.5">
        {slots.length > 0 && (
          <p className="text-2xs font-bold uppercase tracking-widest text-white/80">
            Best team · {Number(best!.user_avg_rating).toFixed(1)}
          </p>
        )}
        {slots.map((slot, i) => (
          <div
            key={i}
            className="flex items-center gap-2 rounded-xl border border-neutral-800 bg-neutral-950/85 px-3 py-2 text-sm"
          >
            <span className="w-7 font-mono text-2xs text-neutral-500">{slot.position_assigned}</span>
            <span className="min-w-0 flex-1 truncate font-semibold text-white">{slot.name}</span>
            <span className="font-mono text-neutral-400">{slot.rating}</span>
          </div>
        ))}
      </CourtFloor>
    </section>
  );
}
