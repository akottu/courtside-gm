import { parseStyle } from "@/domain/progression/cosmetics";
import NameText from "@/components/ui/NameText";

/** A GM's name in their unlocked name color. `style` is the profile's avatar_url, where cosmetics are stored. */
export default function GmLabel({
  name,
  style,
  className = "",
}: {
  name: string;
  style: string | null | undefined;
  className?: string;
}) {
  const s = parseStyle(style);
  return (
    <span className={`min-w-0 ${className}`}>
      <NameText text={name} color={s.color} tier={s.colorTier} className="truncate" />
    </span>
  );
}
