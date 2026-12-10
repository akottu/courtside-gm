import Coins from "@/components/ui/Coins";

const ORDINALS = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

/**
 * What a board pays, said plainly where you read it: each place's coins
 * (or named prizes), when they're paid, and anything that doesn't count.
 * With no prizes, it says the board pays none.
 */
export default function PrizeLine({
  prizes,
  per,
  when,
  note,
  className = "",
}: {
  /** Coins by place, 1st first; or named prizes ({ label, coins }). */
  prizes?: readonly number[] | readonly { label: string; coins: number }[];
  /** Coins an hour: one line, "an hour" at its end, and no "Coins …:" label. */
  per?: "hr";
  /** When it's paid ("at midnight ET"). */
  when?: string;
  /** A second line: who doesn't collect, or where coins come from instead. */
  note?: string;
  className?: string;
}) {
  if (!prizes || prizes.length === 0) {
    return (
      <p className={`text-xs text-neutral-400 ${className}`}>
        <span className="font-semibold text-neutral-300">No coins on this board.</span>
        {note && ` ${note}`}
      </p>
    );
  }
  return (
    <div className={`flex flex-col gap-0.5 ${className}`}>
      <p
        className={`flex items-center text-neutral-400 ${per ? "flex-nowrap justify-between gap-x-1 text-2xs" : "flex-wrap gap-x-2.5 gap-y-1 text-xs"}`}
      >
        {/* Coins an hour: no label, "an hour" once at the end, all on one line. */}
        {!per && <span className="font-semibold text-neutral-300">Coins{when ? ` ${when}` : ""}:</span>}
        {prizes.map((p, i) => {
          const label = typeof p === "number" ? ORDINALS[i] : p.label;
          const coins = typeof p === "number" ? p : p.coins;
          return (
            <span key={label} className={`inline-flex items-center whitespace-nowrap ${per ? "gap-0.5" : "gap-1"}`}>
              {label} <Coins amount={coins} />
            </span>
          );
        })}
        {per === "hr" && <span className="whitespace-nowrap">an hour</span>}
      </p>
      {note && <p className="text-2xs text-neutral-500">{note}</p>}
    </div>
  );
}
