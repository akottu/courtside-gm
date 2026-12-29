import Icon from "@/components/ui/Icon";

/**
 * What sits over a locker tile you don't own yet, drawn at full strength over
 * the dimmed tile (the class "tile-lock" keeps it from being dimmed):
 * - not earned: a big lock, or once tapped, how to earn it, fitted to the tile;
 * - earned, not bought: its price, where the lock would be.
 */
export default function TileOverlay({
  state,
  price,
  hint,
  revealed = false,
  affordable = true,
  small = false,
}: {
  state: "locked" | "earned";
  price?: number;
  /** How to earn it (an achievement's first sentence). */
  hint?: string;
  /** Tapped: show the hint instead of the lock. */
  revealed?: boolean;
  /** Earned and enough coins to buy it. */
  affordable?: boolean;
  /** A narrow tile (rings, jerseys): smaller type. */
  small?: boolean;
}) {
  if (state === "locked" && revealed && hint)
    return (
      <span className="tile-lock pointer-events-none absolute inset-0 flex items-center justify-center rounded-[inherit] bg-neutral-950/85 p-1.5">
        <span
          className={`line-clamp-4 text-center font-semibold leading-tight text-white ${small ? "text-4xs" : "text-3xs"}`}
        >
          {hint}
        </span>
      </span>
    );
  return (
    <span aria-hidden className="tile-lock pointer-events-none absolute inset-0 flex items-center justify-center">
      {state === "locked" ? (
        <Icon name="lock" className="text-3xl text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]" />
      ) : (
        <span
          className={`inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 font-money font-bold ${small ? "text-3xs" : "text-xs"} ${affordable ? "text-brand-300" : "text-neutral-400"}`}
        >
          <Icon name="toll" />
          {price?.toLocaleString()}
        </span>
      )}
    </span>
  );
}
