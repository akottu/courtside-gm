import Icon, { EmojiIcon, type IconName } from "@/components/ui/Icon";
import type { LockerKind, SeatTag } from "@/domain/draft/seatTag";
import { traitDef } from "@/domain/modes/xfactor";

/** Package Deal: each pair's link in its own color, so the two halves of a pair match. */
const PAIR_COLORS = ["text-sky-300", "text-pink-300", "text-lime-300", "text-amber-300", "text-violet-300"];

const LOCKER_ICONS: Record<LockerKind, IconName> = {
  duo: "handshake",
  rivals: "sports_mma",
  teammates: "group",
  era: "history",
  "true-five": "target",
  rings: "trophy",
  clutch: "bolt",
  anchor: "shield",
  bargain: "sell",
  cooks: "warning",
};
const LOCKER_TITLES: Record<LockerKind, string> = {
  duo: "Famous duo",
  rivals: "Rivals on one team",
  teammates: "Real teammates",
  era: "Era squad",
  "true-five": "True five",
  rings: "Rings",
  clutch: "Clutch",
  anchor: "Defensive anchor",
  bargain: "Bargain",
  cooks: "Too many stars",
};

/** A coin, edge on to the viewer: what a tied bid's coin flip is shown as. */
function Coin() {
  return (
    <svg viewBox="0 0 20 20" width="1em" height="1em" aria-hidden className="inline-block shrink-0">
      <circle cx="10" cy="10" r="9" fill="#F59E0B" />
      <circle cx="10" cy="10" r="6.2" fill="none" stroke="#B45309" strokeWidth="1.6" />
      <circle cx="10" cy="10" r="2.4" fill="#B45309" />
    </svg>
  );
}

/** Stock Market's move: a small arrow and the number, the arrow kept narrow so the number has the room. */
function Move({ change }: { change: number }) {
  const up = change > 0;
  const n = Math.abs(change);
  return (
    <span className={`flex items-center ${up ? "text-emerald-400" : "text-red-400"}`}>
      <svg viewBox="0 0 6 6" aria-hidden className="h-[0.45em] w-[0.45em] shrink-0">
        <path d={up ? "M3 0 6 6H0z" : "M0 0h6L3 6z"} fill="currentColor" />
      </svg>
      <span className={n >= 10 ? "text-[0.8em]" : ""}>{n}</span>
    </span>
  );
}

/** The mark for a seat card's tag (src/domain/draft/seatTag): an icon, or Stock Market's move. */
export default function SeatTagMark({ tag }: { tag: SeatTag }) {
  const [mark, title] = markOf(tag);
  return (
    <span title={title} aria-label={title} className="flex items-center">
      {mark}
    </span>
  );
}

function markOf(tag: SeatTag): [React.ReactNode, string] {
  const icon = (name: IconName, cls: string) => <Icon name={name} className={cls} />;
  switch (tag.kind) {
    case "signed-before":
      return [icon("ink_pen", "text-sky-300"), "Signed before you took over"];
    case "retiring":
      return [icon("sailing", "text-amber-300"), "Retires if you win"];
    case "trait": {
      const def = traitDef(tag.trait);
      return [
        <EmojiIcon key="t" emoji={def?.emoji ?? "✨"} className={tag.buff ? "text-emerald-300" : "text-red-300"} />,
        def ? `X-Factor: ${def.name}` : "X-Factor",
      ];
    }
    case "market":
      return [
        <Move key="m" change={tag.change} />,
        `${tag.change > 0 ? "Up" : "Down"} ${Math.abs(tag.change)} since bought`,
      ];
    case "stolen":
      return [icon("domino_mask", "text-emerald-300"), "Stolen"];
    case "handed":
      return [icon("swap_horiz", "text-neutral-300"), "Handed to you in the pair"];
    case "hinted":
      return [icon("visibility", "text-violet-300"), "You bought a hint on him"];
    case "nominated":
      return [icon("campaign", "text-sky-300"), "You nominated him"];
    case "taxed":
      return [icon("receipt_long", "text-red-300"), "Signed over the soft cap"];
    case "waited":
      return [icon("hourglass_bottom", "text-sky-300"), "Grabbed once the price had halved"];
    case "pair":
      return [icon("link", PAIR_COLORS[tag.pair % PAIR_COLORS.length]), `Pair ${tag.pair + 1}`];
    case "star":
      return [icon("crown", "text-amber-300"), "Your one-man show"];
    case "locker":
      return [
        icon(LOCKER_ICONS[tag.bonus], tag.bonus === "cooks" ? "text-red-300" : "text-emerald-300"),
        LOCKER_TITLES[tag.bonus],
      ];
    case "coin-flip":
      return [<Coin key="c" />, "Won on a coin flip"];
    case "free":
      return [icon("redeem", "text-emerald-300"), "Free: handed over once the other roster was full"];
  }
}
