import { achievementById } from "@/domain/progression/achievements";
import { nameStyle, parseStyle } from "@/domain/progression/cosmetics";

/**
 * A GM's name in their unlocked name color, with their equipped title
 * underneath when `showTitle` is set. `style` is the profile's avatar_url,
 * where cosmetics are stored.
 */
export default function GmLabel({
  name,
  style,
  showTitle = false,
  className = "",
}: {
  name: string;
  style: string | null | undefined;
  showTitle?: boolean;
  className?: string;
}) {
  const s = parseStyle(style);
  const title = showTitle && s.title ? achievementById.get(s.title)?.name : undefined;
  return (
    <span className={`min-w-0 ${title ? "flex flex-col leading-tight" : ""} ${className}`}>
      <span className="truncate" style={nameStyle(s.color, s.colorTier)}>
        {name}
      </span>
      {title && (
        <span className="truncate text-3xs font-semibold uppercase tracking-wide text-neutral-500">{title}</span>
      )}
    </span>
  );
}
