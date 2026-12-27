import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import { JERSEY_PATH } from "@/domain/players/jerseyColors";
import { kitSeason } from "@/domain/players/jerseyEras";
import { jerseyAvatarPlayer, jerseyKey } from "@/domain/players/jerseyAvatar";
import { jerseyFoil, jerseySparkles } from "@/domain/progression/cosmeticTiers";
import type { ProfileStyle } from "@/domain/progression/cosmetics";
import { jerseyGroup } from "@/domain/progression/lockerSlots";
import { pinnyKit } from "@/domain/progression/practiceKits";
import { jerseyNumber } from "@/domain/types";

/**
 * The jersey a GM wears, standing on their court in the locker's showcase (LockerShowcase): a legend's jersey at its
 * tier, or their practice pinny, with no disc behind it. `numbered`: the GM's own spot carries the number; the
 * teammates beside them wear the same kit, unnumbered.
 */
export default function ShowcaseJersey({
  style,
  numbered,
  className = "",
}: {
  style: ProfileStyle;
  numbered: boolean;
  className?: string;
}) {
  const legend = jerseyAvatarPlayer(style.avatar);
  if (legend) {
    const tier = style.avatarTier ?? 1;
    return (
      <PlayerSilhouette
        teams={legend.teams}
        season={kitSeason(legend)}
        colorway={style.uniform}
        number={numbered ? jerseyNumber(legend) : undefined}
        name={legend.name}
        className={className}
        foil={jerseyFoil(tier, jerseyGroup(jerseyKey(style.avatar) ?? "") ?? undefined)}
        sparkles={jerseySparkles(tier)}
      />
    );
  }
  const kit = pinnyKit(style.avatar);
  if (!kit) return null;
  return (
    <svg viewBox="8 6 84 92" className={className} role="img" aria-label={`${kit.label} practice jersey`}>
      <path d={JERSEY_PATH} fill={kit.base} />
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
