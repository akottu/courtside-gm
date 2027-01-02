import TapTip from "@/components/ui/TapTip";
import Icon, { EmojiIcon, type IconName } from "@/components/ui/Icon";
import type { LockerKind, SeatTag } from "@/domain/draft/seatTag";
import { LOCKER } from "@/domain/modes/lockerRoom";
import { traitDef } from "@/domain/modes/xfactor";
import { ONE_MAN_REST_WEIGHT, ONE_MAN_STAR_WEIGHT } from "@/domain/modes/oneManShow";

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
  cooks: "Too many cooks",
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
    <span className={`flex items-center ${up ? "text-success" : "text-danger"}`}>
      <svg viewBox="0 0 6 6" aria-hidden className="h-[0.45em] w-[0.45em] shrink-0">
        <path d={up ? "M3 0 6 6H0z" : "M0 0h6L3 6z"} fill="currentColor" />
      </svg>
      <span className={n >= 10 ? "text-[0.8em]" : ""}>{n}</span>
    </span>
  );
}

/**
 * The mark for a seat card's tag (src/domain/draft/seatTag): an icon, or Stock Market's move. Hover or tap it for
 * what it means (TapTip), as the net on the card's other end explains itself.
 */
export default function SeatTagMark({ tag }: { tag: SeatTag }) {
  const [mark, title, detail] = markOf(tag);
  return (
    <TapTip
      label={detail ? `${title}: ${detail}` : title}
      className="flex h-full w-full items-center justify-center"
      tipClassName="w-max max-w-[min(240px,calc(100vw-16px))] leading-snug"
      tip={
        <>
          <p className="font-bold text-ink">{title}</p>
          {detail && <p className="text-ink-body">{detail}</p>}
        </>
      }
    >
      {mark}
    </TapTip>
  );
}

/** A tag's mark, its name, and a line on what it means. */
function markOf(tag: SeatTag): [React.ReactNode, string, string?] {
  const icon = (name: IconName, cls: string) => <Icon name={name} className={cls} />;
  switch (tag.kind) {
    case "signed-before":
      return [icon("ink_pen", "text-sky-300"), "Already signed", "He was on the roster you took over."];
    case "retiring":
      return [icon("sailing", "text-amber-300"), "Last ride", "He retires if you win the series."];
    case "trait": {
      const def = traitDef(tag.trait);
      return [
        <EmojiIcon
          key="t"
          emoji={def?.emoji ?? "✨"}
          className={tag.buff ? "text-success-soft" : "text-danger-soft"}
        />,
        def ? `X-Factor: ${def.name}` : "X-Factor",
        def?.text,
      ];
    }
    case "market":
      return [
        <Move key="m" change={tag.change} />,
        `${tag.change > 0 ? "Up" : "Down"} ${Math.abs(tag.change)} since bought`,
        "His rating has moved with the market since you bought him.",
      ];
    case "stolen":
      return [icon("domino_mask", "text-success-soft"), "Stolen", "You took him off the other side."];
    case "handed":
      return [
        icon("swap_horiz", "text-ink-body"),
        "Handed over",
        "Lost the bid on the pair, so you were handed the worse half.",
      ];
    case "hinted":
      return [icon("visibility", "text-violet-300"), "Hinted", "You bought a hint on him before bidding."];
    case "nominated":
      return [icon("campaign", "text-sky-300"), "Nominated", "You put him up for bidding."];
    case "taxed":
      return [icon("receipt_long", "text-danger-soft"), "Luxury tax", "Signed over the soft cap, so he cost extra."];
    case "waited":
      return [
        icon("hourglass_bottom", "text-sky-300"),
        "Waited him out",
        "Grabbed once his price had fallen to half or less.",
      ];
    case "pair":
      return [
        icon("link", PAIR_COLORS[tag.pair % PAIR_COLORS.length]),
        `Pair ${tag.pair + 1}`,
        "Bought together with the other player wearing this link.",
      ];
    case "star":
      return [
        icon("crown", "text-amber-300"),
        "The one-man show",
        `He counts ×${ONE_MAN_STAR_WEIGHT}; the other four ×${ONE_MAN_REST_WEIGHT}.`,
      ];
    case "locker":
      return [
        icon(LOCKER_ICONS[tag.bonus], tag.bonus === "cooks" ? "text-danger-soft" : "text-success-soft"),
        LOCKER_TITLES[tag.bonus],
        tag.bonus === "cooks"
          ? `A Locker Room penalty: one star rated ${LOCKER.STAR_RATING}+ too many.`
          : "His biggest Locker Room bonus.",
      ];
    case "coin-flip":
      return [<Coin key="c" />, "Coin flip", "Tied bids: he was won on a coin flip."];
    case "free":
      return [icon("redeem", "text-success-soft"), "Free", "Handed over at no cost once the other roster was full."];
  }
}
