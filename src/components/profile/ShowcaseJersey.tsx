import JerseyArt from "@/components/ui/JerseyArt";
import { JERSEY_PATH } from "@/domain/players/jerseyColors";
import { jerseyAvatarPlayer } from "@/domain/players/jerseyAvatar";
import type { ProfileStyle } from "@/domain/progression/cosmetics";
import { avatarJerseyKey, DEFAULT_NUMBER, jerseyKit } from "@/domain/progression/jerseyKits";
import { pinnyKit } from "@/domain/progression/practiceKits";
import { jerseyNumber } from "@/domain/types";

/**
 * The jersey a GM wears, standing on their court in the locker's showcase (LockerShowcase): their jersey at its tier,
 * or their practice pinny, with no disc behind it. `numbered`: the GM's own spot carries the number; the teammates
 * beside them wear the same kit, unnumbered.
 */
export default function ShowcaseJersey({
  style,
  name,
  numbered,
  className = "",
}: {
  style: ProfileStyle;
  /** The GM's name, for a Premium jersey's arched word. */
  name?: string | null;
  numbered: boolean;
  className?: string;
}) {
  const key = avatarJerseyKey(style.avatar);
  const kit = key ? jerseyKit(key, style.avatarTier ?? 1) : null;
  if (kit) {
    const legend = jerseyAvatarPlayer(style.avatar);
    const number = legend ? String(jerseyNumber(legend)) : (style.number ?? DEFAULT_NUMBER);
    return <JerseyArt kit={kit} number={numbered ? number : ""} name={name} className={className} />;
  }
  const pinny = pinnyKit(style.avatar);
  if (!pinny) return null;
  return (
    <svg viewBox="8 6 84 92" className={className} role="img" aria-label={`${pinny.label} practice jersey`}>
      <path d={JERSEY_PATH} fill={pinny.base} />
      <path
        d={JERSEY_PATH}
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity={0.55}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
