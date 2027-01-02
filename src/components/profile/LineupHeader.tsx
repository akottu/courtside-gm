import type { ReactNode } from "react";
import Icon from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/iconPaths";
import CenturyPower from "@/components/franchise/CenturyPower";
import ModeName, { type ModeKind } from "@/components/kit/ModeName";

/** Over a best team's court: which team it is, where it came from, its rating, how it did, and a link to it. */
export default function LineupHeader({
  icon,
  color,
  label,
  kind,
  sub,
  rating,
  result,
  vsPool,
  link,
  century = false,
}: {
  /** The mode's icon and color, as on Play and New game (modeInfo). */
  icon: IconName;
  color: string;
  label: string;
  /** A mode's kind, which colours its name (none: the Daily Draft, Weekly Challenge, Daily Mode and Franchise, white). */
  kind?: ModeKind;
  sub: string;
  rating: number | null;
  /** "Won 4–2" / "Lost 3–4" (null: no series, as in Franchise). */
  result: { text: string; won: boolean } | null;
  /** How the rating compares with its pool's best possible starters: "2.4 below the pool's top 5" (null: not shown). */
  vsPool?: string | null;
  link: ReactNode;
  /** A Franchise team's power: at 100+ (Triple Digits) it burns (CenturyPower). */
  century?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5">
      <div className="min-w-0">
        <p className="text-base font-bold text-ink">
          <Icon name={icon} style={{ color }} /> <ModeName kind={kind}>{label}</ModeName>
        </p>
        <p className="text-xs text-ink-muted">{sub}</p>
        {vsPool && <p className="text-2xs text-ink-faint">{vsPool}</p>}
      </div>
      <div className="flex items-baseline gap-3">
        {rating !== null &&
          (century ? (
            <CenturyPower power={rating} className="font-power text-2xl font-extrabold" plainClass="text-ink" />
          ) : (
            <span className="font-power text-2xl font-extrabold text-ink">{rating.toFixed(1)}</span>
          ))}
        {result && (
          <span className={`text-xs font-semibold ${result.won ? "text-success" : "text-danger"}`}>{result.text}</span>
        )}
        {link}
      </div>
    </div>
  );
}
