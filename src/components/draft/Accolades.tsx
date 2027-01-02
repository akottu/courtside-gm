import { cardAccolades } from "@/domain/players/cardAccolades";
import { teamAccentOnDark } from "@/domain/players/teamColors";
import type { Player } from "@/domain/types";

const CHIP = {
  sm: "px-2 py-0.5 text-3xs",
  md: "px-2.5 py-0.5 text-xs",
  lg: "px-2.5 py-1 text-xs",
} as const;

/**
 * A player's honours on a card: what a season version won that season as chips, and his career so far in a dim
 * line under them (cardAccolades); a player without a season, his career as chips.
 *
 * `fixed` (the draft card you bid on): square tags with a team-colored edge on one row, whatever he won (a tag that
 * would wrap to a second row is hidden), and the career line on one line, so the card never changes height.
 */
export default function Accolades({
  player,
  size = "md",
  center = false,
  fixed = false,
  className = "",
}: {
  player: Pick<Player, "season" | "accolades" | "seasonAccolades" | "teams">;
  size?: keyof typeof CHIP;
  fixed?: boolean;
  center?: boolean;
  className?: string;
}) {
  const { chips, byThen } = cardAccolades(player);
  if (fixed) {
    const edge = teamAccentOnDark(player.teams);
    return (
      <div className={`flex flex-col gap-1 ${className}`}>
        <ul className="flex h-[17px] flex-wrap content-start gap-1 overflow-hidden" aria-label="Honours">
          {chips.map((a) => (
            <li
              key={a}
              className="h-[17px] rounded-[3px] border-l-[3px] bg-panel-raised/80 px-1.5 font-badge text-3xs font-bold uppercase leading-[17px] tracking-wide text-ink-bright"
              style={{ borderLeftColor: edge }}
            >
              {a}
            </li>
          ))}
        </ul>
        <p className="truncate text-3xs text-ink-faint" title={byThen ?? undefined}>
          {byThen ?? "\u00a0"}
        </p>
      </div>
    );
  }
  if (chips.length === 0 && !byThen) return null;
  return (
    <div className={`flex flex-col gap-1 ${center ? "items-center text-center" : ""} ${className}`}>
      {chips.length > 0 && (
        <ul className={`flex flex-wrap gap-1 ${center ? "justify-center" : ""}`}>
          {chips.map((a) => (
            <li
              key={a}
              className={`rounded-full border border-accent-line/30 bg-accent-fill/10 font-badge uppercase tracking-wide text-accent-soft ${CHIP[size]}`}
            >
              {a}
            </li>
          ))}
        </ul>
      )}
      {byThen && <p className={`${size === "sm" ? "text-3xs" : "text-2xs"} text-ink-faint`}>{byThen}</p>}
    </div>
  );
}
