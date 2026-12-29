import { achievementById } from "@/domain/progression/achievements";
import { parseStyle } from "@/domain/progression/cosmetics";
import NameText from "@/components/ui/NameText";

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
      <NameText text={name} color={s.color} tier={s.colorTier} className="truncate" />
      {title && (
        <span className="truncate font-nickname text-3xs font-semibold uppercase tracking-wide text-neutral-500">
          {title}
        </span>
      )}
    </span>
  );
}
