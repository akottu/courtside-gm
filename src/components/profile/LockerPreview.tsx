import Avatar from "@/components/ui/Avatar";
import CourtArt from "@/components/ui/CourtArt";
import HeaderBanner from "@/components/ui/HeaderBanner";
import { buildStyle, type ProfileStyle } from "@/domain/progression/cosmetics";
import { withTier } from "@/domain/progression/cosmeticTiers";
import type { WornItem } from "@/domain/progression/lockerSlots";
import { courtLook } from "@/domain/progression/courtStyles";
import NameText from "@/components/ui/NameText";

/** A small picture of what's worn in a slot, at its tier. */
export default function LockerPreview({
  item,
  style,
  displayName,
}: {
  item: WornItem;
  style: ProfileStyle;
  displayName: string | null;
}) {
  switch (item.slot) {
    case "jersey":
      return (
        <Avatar
          name={displayName}
          url={buildStyle({ avatar: style.avatar, avatarTier: style.avatarTier, uniform: style.uniform })}
          size={40}
        />
      );
    case "ring":
      return <Avatar name={displayName} url={buildStyle(style)} size={40} />;
    case "color":
      return (
        <NameText
          text={displayName ?? "GM"}
          color={item.key}
          tier={item.tier}
          className="max-w-full truncate text-xs font-bold"
        />
      );
    case "court":
      return (
        <span className="relative block h-10 w-14 overflow-hidden rounded-md">
          {(() => {
            const look = courtLook(item.key, item.tier);
            return look && <CourtArt look={look} fit="height" mini />;
          })()}
        </span>
      );
    case "header":
      return (
        <HeaderBanner header={withTier(item.key, style.headerTier)} className="h-10 w-14">
          {null}
        </HeaderBanner>
      );
  }
}
