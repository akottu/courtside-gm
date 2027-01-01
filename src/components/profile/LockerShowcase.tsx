import Avatar from "@/components/ui/Avatar";
import CourtArt from "@/components/ui/CourtArt";
import NameText from "@/components/ui/NameText";
import { BannerArt } from "@/components/ui/HeaderBanner";
import { achievementById } from "@/domain/progression/achievements";
import { withTier } from "@/domain/progression/cosmeticTiers";
import { buildStyle, type ProfileStyle } from "@/domain/progression/cosmetics";
import { courtLook } from "@/domain/progression/courtStyles";
import ShowcaseJersey from "./ShowcaseJersey";

/** Where the five stand on the half court, in feet (50 wide, 47 from the baseline): the GM at the top of the key. */
const SPOTS: readonly { x: number; y: number; you?: boolean }[] = [
  { x: 25, y: 30, you: true },
  { x: 40.5, y: 20 },
  { x: 9.5, y: 20 },
  { x: 34, y: 8.5 },
  { x: 16, y: 8.5 },
];

/**
 * Everything a GM wears, together, the way others see it: their banner across the top with their ring, jersey and
 * name on it (their nickname under it, and the title they wear, in the nickname font, as their profile and lists show), and their court below with five players in their jersey. `style` is what to show, which may be a tier
 * being tried on rather than the one worn (LockerUpgrades).
 */
export default function LockerShowcase({
  displayName,
  nickname = null,
  style,
}: {
  displayName: string | null;
  /** Their nickname ("The Creator"), as their profile shows it. */
  nickname?: string | null;
  style: ProfileStyle;
}) {
  const court = courtLook(style.court, style.courtTier ?? 1);
  const pad = court ? 2 * (court.apron.stripes?.length ?? 0) : 0;
  const title = style.title ? achievementById.get(style.title)?.name : undefined;
  return (
    <div className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950">
      <div className="relative">
        <BannerArt header={withTier(style.header, style.headerTier)} />
        <div className="relative flex items-center gap-3 px-3 py-3">
          <Avatar name={displayName} url={buildStyle(style)} size={56} />
          <div className="min-w-0">
            <NameText
              as="p"
              text={displayName}
              color={style.color}
              tier={style.colorTier}
              className="truncate text-base font-bold"
            />
            {nickname && <p className="truncate font-nickname text-base text-brand-200">&ldquo;{nickname}&rdquo;</p>}
            {title && (
              <p className="truncate font-nickname text-3xs uppercase tracking-wide text-neutral-300">{title}</p>
            )}
          </div>
        </div>
      </div>
      {court ? (
        <div className="relative" style={{ padding: `${14 + pad}px ${6 + pad}px ${6 + pad}px` }}>
          <CourtArt look={court} />
          <div className="relative aspect-[50/47]">
            {SPOTS.map((s) => (
              <div
                key={`${s.x}-${s.y}`}
                className="absolute -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]"
                style={{ left: `${(s.x / 50) * 100}%`, top: `${(s.y / 47) * 100}%`, width: s.you ? "18%" : "13%" }}
              >
                <ShowcaseJersey
                  style={style}
                  name={displayName}
                  numbered={Boolean(s.you)}
                  className="aspect-[84/94] w-full"
                />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="px-3 pb-3 text-2xs text-neutral-500">No court on. Pick one in the Court tab.</p>
      )}
    </div>
  );
}
