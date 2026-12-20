import type { IconName } from "@/components/ui/iconPaths";
import { iconForEmoji } from "@/components/ui/emojiIcons";
import { MODE_CATALOG } from "@/domain/modes/catalog";
import {
  ALT_MODE_COLOR,
  GROUP_MODE_COLOR,
  PUZZLE_MODE_COLOR,
  SOLO_MODE_COLOR,
  STANDARD_MODE_COLOR,
} from "@/domain/modes/modes";

/** Name, icon and colour for every mode a game can be played in, solo runs and groups included. */
export const MODE_INFO: Record<string, { name: string; icon: IconName; color: string }> = {
  standard: { name: "Standard", icon: "star", color: STANDARD_MODE_COLOR },
  blacktop: { name: "Blacktop", icon: "sports_basketball", color: ALT_MODE_COLOR },
  "full-gm": { name: "Full GM", icon: "assignment", color: ALT_MODE_COLOR },
  deficit: { name: "Deficit", icon: "trending_down", color: ALT_MODE_COLOR },
  mystery: { name: "Mystery", icon: "help", color: ALT_MODE_COLOR },
  nomination: { name: "Nomination", icon: "my_location", color: ALT_MODE_COLOR },
  "sunk-cost": { name: "Sunk Cost", icon: "money_off", color: ALT_MODE_COLOR },
  xfactor: { name: "X-Factor", icon: "star_shine", color: ALT_MODE_COLOR },
  gauntlet: { name: "Gauntlet", icon: "local_fire_department", color: SOLO_MODE_COLOR },
  "playoff-run": { name: "Playoff Run", icon: "trophy", color: SOLO_MODE_COLOR },
  career: { name: "Story Mode", icon: "auto_stories", color: SOLO_MODE_COLOR },
  cut: { name: "The Cut", icon: "content_cut", color: GROUP_MODE_COLOR },
  "second-price": { name: "Second Price", icon: "counter_2", color: ALT_MODE_COLOR },
  "open-book": { name: "Open Book", icon: "visibility", color: ALT_MODE_COLOR },
  "give-and-take": { name: "Give and Take", icon: "balance", color: ALT_MODE_COLOR },
  "locker-room": { name: "Locker Room", icon: "door_open", color: ALT_MODE_COLOR },
  "luxury-tax": { name: "Luxury Tax", icon: "diamond", color: ALT_MODE_COLOR },
  steal: { name: "Steal", icon: "back_hand", color: ALT_MODE_COLOR },
  "bidding-war": { name: "Bidding War", icon: "gavel", color: ALT_MODE_COLOR },
  "sealed-list": { name: "Sealed List", icon: "edit_note", color: GROUP_MODE_COLOR },
  "read-the-room": { name: "Read the Room", icon: "my_location", color: GROUP_MODE_COLOR },
  "tag-team": { name: "Tag Team", icon: "handshake", color: GROUP_MODE_COLOR },
  "package-deal": { name: "Package Deal", icon: "link", color: ALT_MODE_COLOR },
  "falling-price": { name: "Falling Price", icon: "hourglass_bottom", color: ALT_MODE_COLOR },
  downhill: { name: "Downhill", icon: "downhill_skiing", color: ALT_MODE_COLOR },
  "one-man-show": { name: "One-Man Show", icon: "mic", color: ALT_MODE_COLOR },
  "snake-draft": { name: "Snake Draft", icon: "sync_alt", color: ALT_MODE_COLOR },
  mulligan: { name: "Mulligan", icon: "replay", color: ALT_MODE_COLOR },
  "cut-and-choose": { name: "You Cut, I Choose", icon: "cake", color: ALT_MODE_COLOR },
  "stock-market": { name: "Stock Market", icon: "trending_up", color: ALT_MODE_COLOR },
  "franchise-tag": { name: "Franchise Tag", icon: "loyalty", color: ALT_MODE_COLOR },
  "pick-auction": { name: "Pick Auction", icon: "counter_1", color: ALT_MODE_COLOR },
  "perfect-team": { name: "Perfect Team", icon: "extension", color: PUZZLE_MODE_COLOR },
  "higher-lower": { name: "Higher or Lower", icon: "height", color: PUZZLE_MODE_COLOR },
  "beat-the-number": { name: "Power Golf", icon: "golf_course", color: PUZZLE_MODE_COLOR },
  "rescue-job": { name: "Rescue Job", icon: "medical_services", color: PUZZLE_MODE_COLOR },
};

// A mode on New game shows the same icon everywhere: its catalog emoji's
// (src/components/ui/emojiIcons); a catalog mode missing above gets its
// catalog name and color too. The icons above stand for modes no longer
// listed (Story Mode, You Cut I Choose, Franchise Tag).
for (const m of MODE_CATALOG) {
  const id = m.id === "group-gauntlet" ? "cut" : m.id;
  const icon = iconForEmoji(m.emoji);
  if (!icon) continue;
  MODE_INFO[id] = MODE_INFO[id] ? { ...MODE_INFO[id], icon } : { name: m.name, icon, color: m.color };
}

export const modeInfo = (id: string | null | undefined) => MODE_INFO[id ?? "standard"] ?? MODE_INFO.standard;
