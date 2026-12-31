import { cardAccolades } from "@/domain/players/cardAccolades";
import type { Player } from "@/domain/types";

const CHIP = {
  sm: "px-2 py-0.5 text-3xs",
  md: "px-2.5 py-0.5 text-xs",
  lg: "px-2.5 py-1 text-xs",
} as const;

/**
 * A player's honours on a card: what a season version won that season as chips, and his career so far in a dim
 * line under them (cardAccolades); a player without a season, his career as chips.
 */
export default function Accolades({
  player,
  size = "md",
  center = false,
  className = "",
}: {
  player: Pick<Player, "season" | "accolades" | "seasonAccolades">;
  size?: keyof typeof CHIP;
  center?: boolean;
  className?: string;
}) {
  const { chips, byThen } = cardAccolades(player);
  if (chips.length === 0 && !byThen) return null;
  return (
    <div className={`flex flex-col gap-1 ${center ? "items-center text-center" : ""} ${className}`}>
      {chips.length > 0 && (
        <ul className={`flex flex-wrap gap-1 ${center ? "justify-center" : ""}`}>
          {chips.map((a) => (
            <li
              key={a}
              className={`rounded-full border border-brand-500/30 bg-brand-500/10 font-badge uppercase tracking-wide text-brand-300 ${CHIP[size]}`}
            >
              {a}
            </li>
          ))}
        </ul>
      )}
      {byThen && <p className={`${size === "sm" ? "text-3xs" : "text-2xs"} text-neutral-500`}>{byThen}</p>}
    </div>
  );
}
